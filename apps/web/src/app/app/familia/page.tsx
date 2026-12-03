"use client";

import { useState } from "react";
import { useLuft } from "@/components/luft/shell";
import { Alert, Bar, Button, Card, Celebration, Checkbox, Chip, Field, Header, Icon, Screen, Sheet, Tip } from "@/components/luft/ui";
import { PendingInvitation } from "@/components/luft/v2";
import { ContributionSheet, GoalCard, GoalSheet, InviteSheet, METRICS } from "@/components/luft/v2/household";
import { ConfirmSheet, ConsentBox, Empty, Facts, PageState, SheetHead, StatusChip } from "@/components/luft/v2/kit";
import { cop, errorCode, fmtDate, plural, send, uploadFile, useAction, useResource } from "@/lib/v2/api";
import type { HouseholdBoard, HouseholdMember, MemberRole, Metric, PlanCode, SharedGoal, ShareLevel, SubscriptionView } from "@/lib/v2/types";

type Tab = "hogar" | "metas";
type SubView = "main" | "sharing" | "settings";

const HUMAN_ROLE: Record<MemberRole, string> = {
  OWNER: "Titular · con ruta propia",
  BENEFICIARY: "Con ruta propia",
  SUPPORT: "Red de apoyo",
};

const HUMAN_SHARE: Record<ShareLevel, string> = {
  NONE: "Solo yo",
  BENEFICIARIES: "Familia con ruta",
  ALL: "Todo el hogar",
};

const HUMAN_SHARE_DESC: Record<ShareLevel, string> = {
  NONE: "Nadie más en el hogar puede ver esta métrica.",
  BENEFICIARIES: "Solo quienes tienen ruta propia en el hogar.",
  ALL: "Todos en el hogar, incluida la red de apoyo.",
};

const INVITATION = {
  PENDING: ["amber", "Invitación enviada"],
  ACCEPTED: ["green", "Aceptada"],
  REVOKED: ["", "Cancelada"],
  EXPIRED: ["red", "Vencida"],
} as const;

function planForSeats(seats: number, subscription: SubscriptionView | null): { code: PlanCode; price: number } {
  const code: PlanCode = seats <= 2 ? "DUO" : "FAMILIA";
  const found = subscription?.plans.find((p) => p.code === code) ?? subscription?.plans.find((p) => p.maxSeats >= seats);
  return { code: found?.code ?? code, price: found?.pricePerSeatCOP ?? 600_000 };
}

export default function FamilyPage() {
  const { notify } = useLuft();
  const board = useResource<HouseholdBoard>("/luft/household");
  const subscription = useResource<SubscriptionView>("/luft/subscription");
  const [justCreated, setJustCreated] = useState<{ name: string; seats: number } | null>(null);

  if (!board.data) {
    return <PageState title="LUFT Familia" back="/app" failure={board.failure} onRetry={board.reload} label="Abriendo tu hogar…" />;
  }

  const refresh = (next?: HouseholdBoard, message?: string) => {
    if (next) board.setData(next);
    else void board.reload();
    void subscription.reload();
    if (message) notify(message);
  };

  if (justCreated && board.data.household) {
    return (
      <Celebration
        badge="Hogar creado"
        title="¡Tu hogar está listo!"
        text={`${justCreated.name} ya existe. Invita a tu familia para empezar a avanzar juntos.`}
        stats={[
          { label: "Rutas", value: `1 de ${justCreated.seats} en uso`, icon: "group" },
          { label: "Privacidad", value: "Solo lo que autorices", icon: "lock" },
        ]}
        next={{
          label: "Invita a tu familia",
          text: "Con ruta propia o como red de apoyo. También pueden crear su primera meta.",
          icon: "favorite_fill",
        }}
      >
        <Button variant="white" onClick={() => setJustCreated(null)}>
          Ir a mi hogar
        </Button>
      </Celebration>
    );
  }

  return board.data.household ? (
    <Household
      board={board.data}
      subscription={subscription.data}
      onSubscription={(next) => {
        subscription.setData(next);
        void board.reload();
        notify("Rutas actualizadas.");
      }}
      refresh={refresh}
    />
  ) : (
    <Onboarding
      board={board.data}
      subscription={subscription.data}
      onCreated={(createdBoard, name, seats) => {
        setJustCreated({ name, seats });
        refresh(createdBoard);
      }}
    />
  );
}

function Onboarding({
  board,
  subscription,
  onCreated,
}: {
  board: HouseholdBoard;
  subscription: SubscriptionView | null;
  onCreated: (next: HouseholdBoard, name: string, seats: number) => void;
}) {
  const [step, setStep] = useState<"intro" | "routes" | "name">("intro");
  const [seats, setSeats] = useState(3);
  const [name, setName] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [showFullConsent, setShowFullConsent] = useState(false);
  const [validationError, setValidationError] = useState("");
  const create = useAction();

  const { code, price } = planForSeats(seats, subscription);

  const submitCreate = () => {
    if (name.trim().length < 2 || !accepted) {
      setValidationError("Para crear tu hogar, escribe un nombre y acepta la autorización.");
      return;
    }
    setValidationError("");
    void create.run(async () => {
      await send("POST", "/luft/subscription", { planCode: code, seats });
      const created = await send<HouseholdBoard>("POST", "/luft/household", {
        name: name.trim(),
        accepted: true,
      });
      onCreated(created, name.trim(), seats);
    });
  };

  if (step === "routes") {
    return (
      <Screen className="v2-wide">
        <Header
          back
          onBack={() => setStep("intro")}
          progress={50}
          step="Paso 1 de 2 · Elige cuántas rutas"
          title="Crea tu hogar"
          subtitle="¿Cuántas personas tendrán su ruta?"
        />
        <div className="l-body">
          <Card>
            <p className="l-muted">Contándote a ti. Cada ruta es una identidad financiera independiente.</p>
            <div className="l-row between">
              <div>
                <strong style={{ fontSize: 24 }}>{seats}</strong>
                <span className="l-small" style={{ display: "block" }}>rutas completas (Tú + {seats - 1})</span>
              </div>
              <div className="v2-stepper">
                <button
                  type="button"
                  aria-label="Quitar una ruta"
                  disabled={seats <= 2}
                  onClick={() => setSeats((s) => Math.max(2, s - 1))}
                >
                  −
                </button>
                <strong aria-live="polite">{seats}</strong>
                <button
                  type="button"
                  aria-label="Agregar una ruta"
                  disabled={seats >= 5}
                  onClick={() => setSeats((s) => Math.min(5, s + 1))}
                >
                  +
                </button>
              </div>
            </div>
            <p className="l-small">Mínimo 2 · máximo 5</p>
            <hr className="l-divider" />
            <Facts
              items={[
                { label: "Precio por ruta", value: cop(price) },
                { label: `Total del plan · ${seats} rutas`, value: cop(price * seats) },
              ]}
            />
          </Card>

          <Tip icon="group" title="¿Alguien que solo quiere apoyar?">
            Invítalo como red de apoyo: aporta a las metas y no usa ruta.
          </Tip>

          <p className="l-fine">
            Elegirlo aquí no genera ningún cobro. Puedes cambiarlo después desde Ajustes.
          </p>
          <Button arrow onClick={() => setStep("name")}>
            Continuar
          </Button>
        </div>
      </Screen>
    );
  }

  if (step === "name") {
    return (
      <Screen className="v2-wide">
        <Header
          back
          onBack={() => setStep("routes")}
          title="Crea tu hogar"
          subtitle="Paso 2 de 2 · Nombra tu hogar"
        />
        <div className="l-body">
          <Card>
            <Field label="Nombre del hogar" valid={name.trim().length >= 2}>
              <input
                value={name}
                maxLength={80}
                placeholder="Ej.: Familia Oliveros"
                onChange={(event) => {
                  setName(event.target.value);
                  setValidationError("");
                }}
              />
            </Field>
            <div className="l-row between" style={{ padding: "12px 14px", borderRadius: 14, background: "var(--l-n-50)" }}>
              <div className="l-row" style={{ gap: 10 }}>
                <span className="l-icon-box sm"><Icon name="group" size={18} /></span>
                <div>
                  <strong style={{ display: "block", fontSize: 14 }}>Plan familiar · {seats} rutas</strong>
                  <p className="l-small">{cop(price)} por ruta</p>
                </div>
              </div>
              <button type="button" className="l-link-button" onClick={() => setStep("routes")}>
                Cambiar
              </button>
            </div>
          </Card>

          <Card>
            <div className="l-row between">
              <span className="l-overline">Texto de la autorización</span>
              <span className="l-small">Versión {board.consent.version}</span>
            </div>
            {showFullConsent ? (
              <ConsentBox text={board.consent.text} />
            ) : (
              <p className="l-small" style={{ lineHeight: 1.5 }}>
                {board.consent.text.slice(0, 180)}
                {board.consent.text.length > 180 ? "…" : ""}
              </p>
            )}
            <button
              type="button"
              className="l-link-button"
              style={{ justifySelf: "start", paddingLeft: 0 }}
              onClick={() => setShowFullConsent((prev) => !prev)}
            >
              {showFullConsent ? "Ocultar texto completo" : "Leer texto completo"}
            </button>
          </Card>

          <Card style={accepted ? { border: "1.5px solid var(--l-blue-400)", background: "var(--l-blue-50)" } : undefined}>
            <Checkbox
              checked={accepted}
              onChange={(val) => {
                setAccepted(val);
                setValidationError("");
              }}
            >
              <strong style={{ display: "block", fontSize: 14, marginBottom: 2 }}>Acepto participar en este hogar</strong>
              <span className="l-small">Mi cuenta, expediente, puntaje y productos siguen siendo míos. Solo comparto lo que autorice y puedo salir cuando quiera.</span>
            </Checkbox>
          </Card>

          {validationError && <Alert>{validationError}</Alert>}
          {create.failure && <Alert>{create.failure}</Alert>}
          <Button disabled={create.busy} onClick={submitCreate}>
            {create.busy ? "Creando tu hogar…" : "Crear mi hogar"}
          </Button>
        </div>
      </Screen>
    );
  }

  return (
    <Screen className="v2-wide">
      <Header back="/app" title="LUFT Familia" subtitle="Avancen juntos, cada uno con su ruta" />
      <div className="l-body" style={{ gap: 20 }}>
        <PendingInvitation />
        <Card>
          <div className="l-row" style={{ gap: 14, alignItems: "flex-start" }}>
            <span className="l-icon-box" style={{ width: 48, height: 48, borderRadius: 16, background: "var(--l-blue-500)", color: "#fff" }}>
              <Icon name="group" size={24} />
            </span>
            <div className="l-grow">
              <h2 style={{ fontSize: 19, lineHeight: "24px", fontWeight: 700 }}>Un hogar, rutas independientes</h2>
              <p className="l-small" style={{ marginTop: 4 }}>Comparten metas y apoyo, no su identidad financiera.</p>
            </div>
          </div>
          <div className="l-stack" style={{ gap: 14, padding: 14, borderRadius: 16, background: "var(--l-n-50)" }}>
            <div className="l-row" style={{ gap: 12, alignItems: "flex-start" }}>
              <span className="l-icon-box sm" style={{ background: "#fff" }}><Icon name="person" size={16} /></span>
              <div>
                <strong style={{ display: "block", fontSize: 14 }}>Cada quien con su ruta</strong>
                <span className="l-small">Su propia cuenta, expediente, puntaje y productos.</span>
              </div>
            </div>
            <div className="l-row" style={{ gap: 12, alignItems: "flex-start" }}>
              <span className="l-icon-box sm" style={{ background: "#fff" }}><Icon name="flag" size={16} /></span>
              <div>
                <strong style={{ display: "block", fontSize: 14 }}>Metas del hogar</strong>
                <span className="l-small">Aportan juntos a un propósito: un semestre, un arriendo, un fondo de emergencias.</span>
              </div>
            </div>
            <div className="l-row" style={{ gap: 12, alignItems: "flex-start" }}>
              <span className="l-icon-box sm" style={{ background: "#fff" }}><Icon name="lock" size={16} /></span>
              <div>
                <strong style={{ display: "block", fontSize: 14 }}>Privado por defecto</strong>
                <span className="l-small">Cada persona decide qué comparte, una métrica a la vez.</span>
              </div>
            </div>
          </div>
        </Card>

        <section className="l-stack">
          <div className="l-section-title"><h2>Cómo empezar</h2></div>
          <Card>
            <div className="v2-step-list">
              <div>
                <span className="num">1</span>
                <div>
                  <strong>Elige cuántas rutas incluye tu plan</strong>
                  <p className="l-small">De 2 a 5, contándote a ti.</p>
                </div>
              </div>
              <div>
                <span className="num">2</span>
                <div>
                  <strong>Nombra tu hogar y acepta la autorización</strong>
                  <p className="l-small">Te toma menos de un minuto.</p>
                </div>
              </div>
              <div>
                <span className="num">3</span>
                <div>
                  <strong>Invita a tu familia</strong>
                  <p className="l-small">Con ruta propia o como red de apoyo.</p>
                </div>
              </div>
            </div>
          </Card>
        </section>

        <p className="l-fine l-row" style={{ justifyContent: "center", gap: 6 }}>
          <Icon name="info" size={14} />Crear tu hogar no genera ningún cobro.
        </p>
        <Button onClick={() => setStep("routes")}>
          Crear mi hogar
        </Button>
      </div>
    </Screen>
  );
}

function Household({
  board,
  subscription,
  onSubscription,
  refresh,
}: {
  board: HouseholdBoard;
  subscription: SubscriptionView | null;
  onSubscription: (next: SubscriptionView) => void;
  refresh: (next?: HouseholdBoard, message?: string) => void;
}) {
  const household = board.household!;
  const me = board.me!;
  const isOwner = household.isOwner;
  const [subView, setSubView] = useState<SubView>("main");
  const [tab, setTab] = useState<Tab>("hogar");
  const [sheet, setSheet] = useState<"" | "invite" | "routes" | "goal" | "rename" | "leave" | "consent">("");
  const [goal, setGoal] = useState<SharedGoal | null>(null);
  const [contribute, setContribute] = useState<SharedGoal | null>(null);
  const [removing, setRemoving] = useState<HouseholdMember | null>(null);
  const [selectedMember, setSelectedMember] = useState<HouseholdMember | null>(null);
  const [editingMetric, setEditingMetric] = useState<Metric | null>(null);
  const [name, setName] = useState(household.name);
  const [consentNeeded, setConsentNeeded] = useState(false);
  const [routeSeats, setRouteSeats] = useState(board.seats?.total ?? subscription?.subscription?.seats ?? 2);
  const action = useAction();

  const close = () => {
    setSheet("");
    setGoal(null);
    setContribute(null);
    setRemoving(null);
    setSelectedMember(null);
    setEditingMetric(null);
    action.setFailure("");
  };

  const run = (work: () => Promise<HouseholdBoard>, message: string) =>
    action.run(async () => {
      const next = await work();
      close();
      refresh(next, message);
    });

  const setPermission = (metric: Metric, level: ShareLevel) =>
    action.run(async () => {
      try {
        const next = await send<HouseholdBoard>("PUT", "/luft/household/permissions", { [metric]: level });
        setEditingMetric(null);
        refresh(next, "Permisos actualizados.");
        setConsentNeeded(false);
      } catch (cause) {
        if (errorCode(cause) === "consent_required") setConsentNeeded(true);
        throw cause;
      }
    });

  const reauthorize = () =>
    action.run(async () => {
      await send("POST", "/luft/consents", {
        kind: "HOUSEHOLD_SHARING",
        accepted: true,
        version: board.consent.version,
      });
      setConsentNeeded(false);
      refresh(undefined, "Autorización renovada. Ya puedes elegir qué compartes.");
    });

  const attach = (id: string, file: File) =>
    action.run(async () => {
      await uploadFile(`/luft/household/contributions/${id}/support`, file);
      refresh(undefined, "Soporte cargado.");
    });

  const saveRoutes = () =>
    action.run(async () => {
      const { code } = planForSeats(routeSeats, subscription);
      const next = await send<SubscriptionView>("POST", "/luft/subscription", {
        planCode: code,
        seats: routeSeats,
      });
      close();
      onSubscription({ ...subscription!, ...next });
    });

  const pending = board.invitations.filter((invitation) => invitation.status === "PENDING");
  const activeGoals = board.goals.filter((item) => item.status === "ACTIVE").length;
  const stats = board.board;
  const totalRoutes = board.seats?.total ?? 2;
  const usedRoutes = board.seats?.used ?? 1;
  const freeRoutes = Math.max(0, totalRoutes - usedRoutes);
  const sharedCount = METRICS.filter((m) => me.permissions[m] !== "NONE").length;
  const sharingSummary =
    sharedCount === 0 ? "Todo privado · 0 de 5 métricas" : `${sharedCount} de 5 métricas compartidas`;
  const withRouteCount = board.members.filter((m) => m.role !== "SUPPORT").length;
  const otherNames = board.members
    .filter((m) => !m.isSelf)
    .map((m) => m.firstName)
    .join(" y ");

  if (subView === "sharing") {
    return (
      <Screen className="v2-wide">
        <Header back onBack={() => setSubView("main")} title="Qué compartes" subtitle={`Con ${household.name}`} />
        <div className="l-body">
          <Card>
            <div className="v2-card-head">
              <div>
                <h3>Privado por defecto</h3>
                <p className="l-small">Nadie ve tus datos hasta que tú lo decidas. Elige quién ve cada métrica.</p>
              </div>
              <Chip icon="lock">{sharedCount} de 5</Chip>
            </div>
            <p className="l-small">Tu cuenta, expediente y productos nunca se comparten. Compartir métricas es opcional.</p>
          </Card>

          {consentNeeded && (
            <Tip tone="amber" icon="warning" title="Retiraste tu autorización para compartir">
              <span style={{ display: "block", marginBottom: 8 }}>Para compartir métricas vuelve a aceptarla.</span>
              <button type="button" className="v2-mini" disabled={action.busy} onClick={reauthorize}>
                Aceptar de nuevo
              </button>
            </Tip>
          )}

          <Card>
            <div className="v2-card-head">
              <h3>Tus métricas</h3>
            </div>
            <div className="l-list" style={{ margin: "0 -16px" }}>
              {METRICS.map((metric) => {
                const level = me.permissions[metric];
                return (
                  <button
                    key={metric}
                    type="button"
                    style={{ width: "100%", textAlign: "left", background: "transparent", border: 0, cursor: "pointer" }}
                    onClick={() => setEditingMetric(metric)}
                  >
                    <span className="l-grow">
                      <strong>{board.metricLabels[metric]}</strong>
                      <small>{HUMAN_SHARE[level]}</small>
                    </span>
                    <Icon name="chevron_right" size={18} />
                  </button>
                );
              })}
            </div>
          </Card>

          <p className="l-fine">
            Los cambios se guardan al instante. Para salir del hogar o retirar tu autorización, ve a Ajustes del hogar.
          </p>
        </div>

        {editingMetric && (
          <Sheet title={`¿Quién ve ${board.metricLabels[editingMetric].toLowerCase()}?`} onClose={() => setEditingMetric(null)}>
            <SheetHead title={`¿Quién ve ${board.metricLabels[editingMetric].toLowerCase()}?`}>
              Elige con quién compartes esta métrica. Puedes cambiarlo cuando quieras.
            </SheetHead>
            <div className="l-stack">
              {board.shareLevels.map((level) => {
                const active = me.permissions[editingMetric] === level;
                return (
                  <button
                    key={level}
                    type="button"
                    disabled={action.busy}
                    className={`v2-mini ${active ? "" : "ghost"}`}
                    style={{ justifyContent: "space-between", padding: "12px 14px", textAlign: "left" }}
                    onClick={() => setPermission(editingMetric, level)}
                  >
                    <span className="l-stack" style={{ gap: 2 }}>
                      <strong>{HUMAN_SHARE[level]}</strong>
                      <small className="l-small">{HUMAN_SHARE_DESC[level]}</small>
                    </span>
                    {active && <Icon name="check" size={18} />}
                  </button>
                );
              })}
            </div>
          </Sheet>
        )}
      </Screen>
    );
  }

  if (subView === "settings") {
    const { price } = planForSeats(totalRoutes, subscription);
    const { price: newPrice } = planForSeats(routeSeats, subscription);
    const minRoutes = Math.max(2, usedRoutes);
    return (
      <Screen className="v2-wide">
        <Header back onBack={() => setSubView("main")} title="Ajustes del hogar" subtitle={household.name} />
        <div className="l-body">
          {isOwner && (
            <Card>
              <div className="v2-card-head">
                <div>
                  <h3>Plan familiar</h3>
                  <p className="l-small">
                    {totalRoutes} rutas · {usedRoutes} en uso · {cop(price)} c/u
                  </p>
                </div>
                <button
                  type="button"
                  className="l-link-button"
                  onClick={() => {
                    setRouteSeats(totalRoutes);
                    setSheet("routes");
                  }}
                >
                  Cambiar
                </button>
              </div>
              <Facts
                items={[
                  { label: "En uso", value: `${usedRoutes} ${usedRoutes === 1 ? "ruta" : "rutas"}` },
                  { label: "Libres", value: `${freeRoutes} ${freeRoutes === 1 ? "ruta" : "rutas"}` },
                ]}
              />
            </Card>
          )}

          <Card>
            <div className="v2-card-head">
              <h3>Hogar</h3>
            </div>
            <div className="l-list" style={{ margin: "0 -16px" }}>
              <div>
                <span className="l-grow">
                  <strong>Nombre del hogar</strong>
                  <small>{household.name}</small>
                </span>
                {isOwner && (
                  <button type="button" className="l-link-button" onClick={() => setSheet("rename")}>
                    Cambiar
                  </button>
                )}
              </div>
              <div>
                <span className="l-grow">
                  <strong>Qué compartes</strong>
                  <small>{sharingSummary}</small>
                </span>
                <button type="button" className="l-link-button" onClick={() => setSubView("sharing")}>
                  Editar
                </button>
              </div>
              <div>
                <span className="l-grow">
                  <strong>Autorización que aceptaste</strong>
                  <small>Versión {board.consent.version}</small>
                </span>
                <button type="button" className="l-link-button" onClick={() => setSheet("consent")}>
                  Ver texto
                </button>
              </div>
            </div>
          </Card>

          <Card>
            <div className="v2-card-head">
              <div>
                <h3>Tu participación</h3>
                <p className="l-small">
                  {HUMAN_ROLE[me.role]}
                  {board.members.find((m) => m.isSelf)?.joinedAt
                    ? ` · desde el ${fmtDate(board.members.find((m) => m.isSelf)!.joinedAt)}`
                    : ""}
                </p>
              </div>
            </div>
            <button type="button" className="v2-mini danger" onClick={() => setSheet("leave")}>
              <Icon name="logout" size={16} />
              {isOwner ? "Cerrar el hogar" : "Salir del hogar"}
            </button>
            <p className="l-small">
              {isOwner ? "Todos dejarán de compartir metas y avance." : "Dejarás de ver las metas y de compartir métricas."}
            </p>
          </Card>
        </div>

        {sheet === "routes" && (
          <Sheet title="Cambiar rutas" onClose={close}>
            <SheetHead title="Cambiar rutas">
              Hoy tienes {totalRoutes} rutas y {usedRoutes} {usedRoutes === 1 ? "está" : "están"} en uso.
            </SheetHead>
            <div className="l-row between">
              <div>
                <strong style={{ fontSize: 22 }}>{routeSeats}</strong>
                <span className="l-small" style={{ display: "block" }}>rutas completas</span>
              </div>
              <div className="v2-stepper">
                <button
                  type="button"
                  aria-label="Quitar una ruta"
                  disabled={routeSeats <= minRoutes}
                  onClick={() => setRouteSeats((s) => Math.max(minRoutes, s - 1))}
                >
                  −
                </button>
                <strong aria-live="polite">{routeSeats}</strong>
                <button
                  type="button"
                  aria-label="Agregar una ruta"
                  disabled={routeSeats >= 5}
                  onClick={() => setRouteSeats((s) => Math.min(5, s + 1))}
                >
                  +
                </button>
              </div>
            </div>
            <p className="l-small">
              No puedes bajar de {minRoutes}: {usedRoutes >= 2 ? "son las rutas en uso" : "el mínimo es 2"} · máximo 5.
            </p>
            <Facts
              items={[
                { label: "Precio por ruta", value: cop(newPrice) },
                { label: `Nuevo total · ${routeSeats} rutas`, value: cop(newPrice * routeSeats) },
              ]}
            />
            {action.failure && <Alert>{action.failure}</Alert>}
            <Button disabled={action.busy} onClick={saveRoutes}>
              {action.busy ? "Guardando…" : "Guardar rutas"}
            </Button>
            <button type="button" className="l-link-button" onClick={close}>Cancelar</button>
          </Sheet>
        )}

        {sheet === "consent" && (
          <Sheet title="Autorización que aceptaste" onClose={close}>
            <SheetHead title={`Versión ${board.consent.version}`}>
              Aceptada al unirte a {household.name}.
            </SheetHead>
            <ConsentBox text={board.consent.text} />
            <Button onClick={close}>Cerrar</Button>
          </Sheet>
        )}

        {sheet === "rename" && (
          <ConfirmSheet
            title="Cambiar nombre del hogar"
            confirm="Guardar nombre"
            busy={action.busy}
            failure={action.failure}
            onClose={close}
            onConfirm={() => {
              if (name.trim().length >= 2) {
                void run(() => send<HouseholdBoard>("PATCH", "/luft/household", { name: name.trim() }), "Nombre actualizado.");
              }
            }}
          >
            <Field label="Nombre del hogar" valid={name.trim().length >= 2}>
              <input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} />
            </Field>
          </ConfirmSheet>
        )}

        {sheet === "leave" && (
          <ConfirmSheet
            title={isOwner ? `¿Cerrar ${household.name}?` : `¿Salir de ${household.name}?`}
            confirm={isOwner ? "Sí, cerrar el hogar" : "Sí, salir del hogar"}
            danger
            busy={action.busy}
            failure={action.failure}
            onClose={close}
            onConfirm={() =>
              run(
                () => send<HouseholdBoard>("POST", "/luft/household/leave", isOwner ? { close: true } : {}),
                isOwner ? "Cerraste tu hogar." : "Saliste del hogar.",
              )
            }
          >
            <p>Esta acción no se puede deshacer.</p>
            {isOwner && otherNames && (
              <p>
                <strong>{otherNames} saldrán del hogar:</strong> sus rutas, cuentas y puntajes siguen siendo suyos.
              </p>
            )}
            <p>
              <strong>Nadie seguirá viendo lo que compartían:</strong> se detienen todos los permisos del hogar.
            </p>
            <p>
              <strong>Tu ruta no cambia:</strong> tu cuenta, expediente y puntaje siguen igual.
            </p>
          </ConfirmSheet>
        )}
      </Screen>
    );
  }

  return (
    <Screen className="v2-wide">
      <Header
        back="/app"
        title={household.name}
        subtitle={
          board.members.length === 1
            ? "Solo tú, por ahora"
            : `${plural(withRouteCount, "integrante con ruta", "integrantes con ruta")}${
                activeGoals ? ` · ${plural(activeGoals, "meta activa", "metas activas")}` : " · sin metas"
              }`
        }
      >
        <div className="v2-pill-tabs" role="tablist" aria-label="Secciones del hogar">
          <button type="button" role="tab" aria-selected={tab === "hogar"} onClick={() => setTab("hogar")}>Hogar</button>
          <button type="button" role="tab" aria-selected={tab === "metas"} onClick={() => setTab("metas")}>Metas{board.goals.length ? ` (${board.goals.length})` : ""}</button>
        </div>
      </Header>
      <div className="l-body">
        {action.failure && !sheet && !goal && !contribute && !removing && <Alert>{action.failure}</Alert>}

        {tab === "hogar" && (
          <div className="v2-cols">
            <div className="v2-main">
              <Card>
                <div>
                  <h3 style={{ fontSize: 17, fontWeight: 700 }}>Tu familia</h3>
                  <p className="l-small">
                    {usedRoutes} de {totalRoutes} rutas en uso
                  </p>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: `repeat(${totalRoutes}, 1fr)`, gap: 6 }}>
                  {Array.from({ length: totalRoutes }).map((_, idx) => (
                    <span key={idx} style={{ height: 6, borderRadius: 999, background: idx < usedRoutes ? "var(--l-blue-500)" : "var(--l-n-200)" }} />
                  ))}
                </div>

                <div className="l-list" style={{ margin: "0 -16px" }}>
                  {board.members.map((member) => (
                    <div key={member.memberId}>
                      <span className="l-avatar">{member.firstName.slice(0, 1).toUpperCase()}</span>
                      <span className="l-grow">
                        <strong>
                          {member.firstName}
                          {member.isSelf ? " (tú)" : ""}
                        </strong>
                        <small>
                          {HUMAN_ROLE[member.role]}
                          {!member.isSelf ? ` · se unió el ${fmtDate(member.joinedAt)}` : ""}
                        </small>
                      </span>
                      {!member.isSelf && (
                        <button type="button" className="l-link-button" onClick={() => setSelectedMember(member)}>
                          Ver
                        </button>
                      )}
                      {isOwner && !member.isSelf && (
                        <button
                          type="button"
                          className="v2-icon-btn danger"
                          aria-label={`Retirar a ${member.firstName} del hogar`}
                          onClick={() => setRemoving(member)}
                        >
                          <Icon name="close" size={18} />
                        </button>
                      )}
                    </div>
                  ))}

                  {pending.map((invitation) => (
                    <div key={invitation.id}>
                      <span className="l-avatar">{(invitation.inviteeName ?? "I").slice(0, 1).toUpperCase()}</span>
                      <span className="l-grow">
                        <strong>{invitation.inviteeName ?? "Persona invitada"}</strong>
                        <small>
                          {HUMAN_ROLE[invitation.role]} · {INVITATION[invitation.status][1].toLowerCase()}
                        </small>
                      </span>
                      <StatusChip tone={INVITATION[invitation.status][0]}>Pendiente</StatusChip>
                      {isOwner && (
                        <button
                          type="button"
                          className="v2-icon-btn danger"
                          aria-label={`Cancelar la invitación de ${invitation.inviteeName ?? "la persona invitada"}`}
                          disabled={action.busy}
                          onClick={() =>
                            run(() => send<HouseholdBoard>("DELETE", `/luft/household/invitations/${invitation.id}`), "Invitación cancelada.")
                          }
                        >
                          <Icon name="close" size={18} />
                        </button>
                      )}
                    </div>
                  ))}

                  {isOwner &&
                    Array.from({ length: freeRoutes }).map((_, idx) => (
                      <div key={`free-${idx}`}>
                        <span className="l-avatar" style={{ background: "var(--l-blue-50)", color: "var(--l-blue-500)", border: "1.5px dashed var(--l-blue-200)" }}>+</span>
                        <span className="l-grow">
                          <strong>Ruta libre</strong>
                          <small>Invita a alguien con ruta propia</small>
                        </span>
                      </div>
                    ))}
                </div>
                {isOwner && (
                  <Button icon="add" onClick={() => setSheet("invite")}>
                    Invitar a mi familia
                  </Button>
                )}
              </Card>

              <Card>
                <div className="v2-card-head">
                  <div>
                    <h3>Avance del hogar</h3>
                    {board.members.length > 1 && <p className="l-small">Lo que cada quien comparte</p>}
                  </div>
                </div>
                {board.members.length === 1 ? (
                  <Empty title="Aquí verán cómo avanzan juntos">
                    Cuando tu familia se una, verás lo que cada quien decida compartir: avance de ruta, lecciones y créditos.
                  </Empty>
                ) : stats ? (
                  <Facts
                    items={[
                      {
                        label: "Avance de ruta",
                        value: stats.routeProgress ? `${stats.routeProgress.averagePercent}%` : "—",
                        hint: stats.routeProgress ? `Promedio de ${stats.routeProgress.sharedBy}` : "Nadie lo comparte",
                      },
                      {
                        label: "Lecciones",
                        value: stats.learning ? String(stats.learning.lessonsCompleted) : "—",
                        hint: stats.learning ? plural(stats.learning.modulesCompleted, "módulo completo", "módulos completos") : "Nadie lo comparte",
                      },
                      {
                        label: "Créditos al día",
                        value: stats.credit ? `${stats.credit.upToDate} de ${stats.credit.sharedBy}` : "—",
                        hint: stats.credit ? "De quienes comparten" : "Nadie lo comparte",
                      },
                      {
                        label: "Metas",
                        value: activeGoals > 0 ? `${activeGoals} ${activeGoals === 1 ? "activa" : "activas"}` : "Sin metas",
                        hint: board.goals[0]?.title,
                      },
                    ]}
                  />
                ) : null}
              </Card>
            </div>

            <aside className="v2-side">
              <Card>
                <div className="v2-card-head">
                  <h3>Tú y tu hogar</h3>
                </div>
                <div className="l-list" style={{ margin: "0 -16px" }}>
                  <button
                    type="button"
                    style={{ width: "100%", textAlign: "left", background: "transparent", border: 0, cursor: "pointer" }}
                    onClick={() => setSubView("sharing")}
                  >
                    <span className="l-icon-box"><Icon name="lock" size={20} /></span>
                    <span className="l-grow">
                      <strong>Qué compartes con tu hogar</strong>
                      <small>{sharingSummary}</small>
                    </span>
                    <Icon name="chevron_right" size={18} />
                  </button>
                  <button
                    type="button"
                    style={{ width: "100%", textAlign: "left", background: "transparent", border: 0, cursor: "pointer" }}
                    onClick={() => setSubView("settings")}
                  >
                    <span className="l-icon-box violet"><Icon name="verified_user" size={20} /></span>
                    <span className="l-grow">
                      <strong>Ajustes del hogar</strong>
                      <small>Rutas, nombre y tu participación</small>
                    </span>
                    <Icon name="chevron_right" size={18} />
                  </button>
                </div>
              </Card>
            </aside>
          </div>
        )}

        {tab === "metas" && (
          <>
            {board.goals.length === 0 ? (
              <div className="l-stack">
                <Card>
                  <Empty
                    title="Creen su primera meta"
                    action={
                      me.role !== "SUPPORT" ? (
                        <Button icon="add" onClick={() => setSheet("goal")}>
                          Crear meta
                        </Button>
                      ) : undefined
                    }
                  >
                    Una meta junta los aportes de tu hogar para un propósito: un semestre, un arriendo, un fondo de emergencias.
                  </Empty>
                </Card>
                <Card>
                  <div className="v2-card-head">
                    <h3>Cómo funcionan los aportes</h3>
                  </div>
                  <div className="l-stack">
                    <div className="l-row">
                      <span className="v2-credit-row" style={{ padding: 0 }}><span className="n">1</span></span>
                      <div>
                        <strong style={{ fontSize: 14 }}>Alguien declara su aporte</strong>
                        <p className="l-small">Cuenta cuánto aportó y cuándo.</p>
                      </div>
                    </div>
                    <div className="l-row">
                      <span className="v2-credit-row" style={{ padding: 0 }}><span className="n">2</span></span>
                      <div>
                        <strong style={{ fontSize: 14 }}>Quien creó la meta lo confirma</strong>
                        <p className="l-small">Solo los aportes confirmados suman al avance.</p>
                      </div>
                    </div>
                    <div className="l-row">
                      <span className="v2-credit-row" style={{ padding: 0 }}><span className="n">3</span></span>
                      <div>
                        <strong style={{ fontSize: 14 }}>El dinero se mueve por fuera</strong>
                        <p className="l-small">LUFT lleva la cuenta; no transfiere ni guarda dinero.</p>
                      </div>
                    </div>
                  </div>
                </Card>
              </div>
            ) : (
              <div className="l-stack">
                <div className="v2-grid2">
                  {board.goals.map((item) => (
                    <GoalCard
                      key={item.id}
                      goal={item}
                      canContribute
                      busy={action.busy}
                      onContribute={() => setContribute(item)}
                      onEdit={() => setGoal(item)}
                      onAttach={attach}
                      onResolve={(id, decision) =>
                        run(
                          () => send<HouseholdBoard>("POST", `/luft/household/contributions/${id}/${decision}`),
                          decision === "confirm" ? "Aporte confirmado." : "Aporte rechazado.",
                        )
                      }
                    />
                  ))}
                </div>
                {me.role !== "SUPPORT" && (
                  <Button variant="secondary" icon="add" onClick={() => setSheet("goal")}>
                    Crear otra meta
                  </Button>
                )}
              </div>
            )}
            <p className="l-fine">
              Los aportes se declaran, no se transfieren: el dinero se mueve por fuera de LUFT.
            </p>
          </>
        )}
      </div>

      {selectedMember && (
        <Sheet title={selectedMember.firstName} onClose={() => setSelectedMember(null)}>
          <SheetHead title={selectedMember.firstName}>
            {HUMAN_ROLE[selectedMember.role]} · desde el {fmtDate(selectedMember.joinedAt)}
          </SheetHead>
          <span className="l-overline">Lo que comparte contigo</span>
          <div className="l-stack" style={{ gap: 8 }}>
            {METRICS.map((metric) => {
              const has = metric in selectedMember.metrics;
              return (
                <div key={metric} className="v2-metric">
                  <div className="row">
                    <span>{board.metricLabels[metric]}</span>
                    <strong>
                      {!has
                        ? "No lo comparte"
                        : metric === "routeProgress"
                          ? selectedMember.metrics.routeProgress
                            ? `${selectedMember.metrics.routeProgress.stageLabel} · ${selectedMember.metrics.routeProgress.percent}%`
                            : "Sin ruta"
                          : metric === "learning"
                            ? selectedMember.metrics.learning
                              ? `${selectedMember.metrics.learning.lessonsCompleted} lecciones · ${selectedMember.metrics.learning.modulesCompleted} módulos`
                              : "0"
                            : metric === "credit"
                              ? selectedMember.metrics.credit
                                ? selectedMember.metrics.credit.upToDate
                                  ? "Al día"
                                  : "Con atraso"
                                : "Sin crédito"
                              : metric === "archetype"
                                ? selectedMember.metrics.archetype?.archetypeName ?? "Por definir"
                                : selectedMember.metrics.score?.value ?? "Sin consulta"}
                    </strong>
                  </div>
                  {has && metric === "routeProgress" && selectedMember.metrics.routeProgress && (
                    <Bar value={selectedMember.metrics.routeProgress.percent} label={selectedMember.firstName} />
                  )}
                </div>
              );
            })}
          </div>
          <p className="l-fine">
            {selectedMember.firstName} decide qué comparte y puede cambiarlo cuando quiera. Nunca verás su cuenta, expediente ni productos.
          </p>
          <Button onClick={() => setSelectedMember(null)}>Cerrar</Button>
        </Sheet>
      )}

      {sheet === "invite" &&
        (freeRoutes === 0 ? (
          <Sheet title="Invitar a tu hogar" onClose={close}>
            <SheetHead title="Invitar a tu hogar">
              Cada persona acepta sus propios términos y decide qué comparte.
            </SheetHead>
            <Tip icon="info" title="Sin rutas libres">
              Tus {totalRoutes} rutas están en uso. Agrega una para invitar a alguien con ruta propia, o invita como red de apoyo.
            </Tip>
            <Button
              variant="secondary"
              onClick={() => {
                setSubView("settings");
                setRouteSeats(Math.min(5, totalRoutes + 1));
                setSheet("routes");
              }}
            >
              Agregar una ruta
            </Button>
            <InviteSheet board={board} onClose={close} onCreated={() => refresh()} />
          </Sheet>
        ) : (
          <InviteSheet board={board} onClose={close} onCreated={() => refresh()} />
        ))}

      {(sheet === "goal" || goal) && (
        <GoalSheet
          goal={goal}
          onClose={close}
          onSaved={(next, message) => {
            close();
            refresh(next, message);
          }}
        />
      )}
      {contribute && (
        <ContributionSheet
          goal={contribute}
          onClose={close}
          onSaved={(message) => {
            close();
            refresh(undefined, message);
          }}
        />
      )}
      {removing && (
        <ConfirmSheet
          title={`¿Retirar a ${removing.firstName} del hogar?`}
          confirm="Sí, retirar"
          danger
          busy={action.busy}
          failure={action.failure}
          onClose={close}
          onConfirm={() =>
            run(
              () => send<HouseholdBoard>("DELETE", `/luft/household/members/${removing.memberId}`),
              `${removing.firstName} ya no hace parte del hogar.`,
            )
          }
        >
          <p>Dejará de ver las metas y lo que el hogar comparte. Su cuenta, su perfil y sus productos no se afectan.</p>
        </ConfirmSheet>
      )}
    </Screen>
  );
}
