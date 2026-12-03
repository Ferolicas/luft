"use client";

import Link from "next/link";
import { useState } from "react";
import { useLuft } from "@/components/luft/shell";
import { Alert, Bar, Button, Card, Celebration, Checkbox, Chip, Field, Header, Icon, MoneyInput, Screen, Sheet, Tip, type IconName } from "@/components/luft/ui";
import { Labeled } from "@/components/luft/v2/household";
import { ConfirmSheet, Facts, Fold, PageState, SheetHead, StatusChip, Steps } from "@/components/luft/v2/kit";
import { cop, errorCode, fmtDate, fmtMonth, plural, send, todayISO, useAction, useResource } from "@/lib/v2/api";
import type { LifeProject, ProjectKind, ProjectsView, RouteOverview } from "@/lib/v2/types";

const KIND_ICON: Record<ProjectKind, IconName> = {
  EDUCACION: "school",
  MOVILIDAD: "speed",
  VIVIENDA: "home",
  EMPRENDIMIENTO: "work",
  OTRO: "flag",
};

type View =
  | { kind: "list" }
  | { kind: "detail"; projectId: string }
  | { kind: "create"; initialKind: ProjectKind | null }
  | { kind: "created"; project: LifeProject }
  | { kind: "completed"; project: LifeProject };

type Modal =
  | { kind: "manage"; project: LifeProject }
  | { kind: "edit"; project: LifeProject }
  | { kind: "save"; project: LifeProject }
  | { kind: "delete"; project: LifeProject }
  | null;

function monthsBetween(targetDate: string): number {
  const now = new Date();
  const end = new Date(`${targetDate}T00:00:00`);
  if (Number.isNaN(end.getTime())) return 1;
  const diff = (end.getFullYear() - now.getFullYear()) * 12 + (end.getMonth() - now.getMonth());
  return Math.max(1, diff);
}

function addMonthsISO(months: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + Math.max(1, Math.min(240, months)));
  return d.toISOString().slice(0, 10);
}

function planStatus(project: LifeProject): { tone: "green" | "amber" | "blue" | ""; label: string } {
  if (project.status === "COMPLETED") return { tone: "green", label: "Cumplido" };
  if (project.status === "PAUSED") return { tone: "", label: "Pausado" };
  if (project.plan.feasible === false) return { tone: "amber", label: "Necesita ajuste" };
  return { tone: "green", label: "En camino" };
}

export default function ProjectsPage() {
  const { notify, reload: reloadDashboard } = useLuft();
  const resource = useResource<ProjectsView>("/luft/projects");
  const route = useResource<RouteOverview>("/luft/route");
  const [view, setView] = useState<View>({ kind: "list" });
  const [modal, setModal] = useState<Modal>(null);
  const action = useAction();
  const data = resource.data;

  if (!data) {
    return <PageState title="Mis proyectos" back="/app" failure={resource.failure} onRetry={resource.reload} label="Abriendo tus proyectos…" />;
  }

  const applied = (next: ProjectsView, message?: string) => {
    resource.setData(next);
    setModal(null);
    if (message) notify(message);
    void reloadDashboard();
    void route.reload();
  };

  const mutate = (work: () => Promise<ProjectsView>, message: string, after?: (next: ProjectsView) => void) =>
    action.run(async () => {
      const next = await work();
      applied(next, message);
      after?.(next);
    });

  if (view.kind === "created") {
    const p = view.project;
    return (
      <Celebration
        badge="Meta y plan listos"
        title="¡Proyecto en marcha!"
        text={`${p.title} ya tiene un plan. Cada ahorro que registres te acerca un poco más.`}
        stats={[
          { label: "Ahorro mensual", value: cop(p.plan.requiredMonthlySavingCOP), icon: "paid" },
          { label: "Ya llevas", value: `${p.plan.progressPercent}% · ${cop(p.savedCOP)}`, icon: "trending_up" },
        ]}
        next={{
          label: "Registra tus ahorros",
          text: `${cop(p.targetCOP)} para ${fmtMonth(p.targetDate)}. Mira cómo crece tu avance.`,
          icon: "flag",
        }}
      >
        <Button variant="white" onClick={() => setView({ kind: "detail", projectId: p.id })}>
          Ir a mi proyecto
        </Button>
      </Celebration>
    );
  }

  if (view.kind === "completed") {
    const p = view.project;
    return (
      <Celebration
        badge="Proyecto cumplido"
        title="¡Lo lograste!"
        text={`Completaste ${p.title} por ${cop(p.targetCOP)}. Un nuevo proyecto abre un nuevo ciclo.`}
        stats={[
          { label: "Meta alcanzada", value: cop(p.targetCOP), icon: "check_circle" },
          { label: "Estado", value: "Cumplido", icon: "flag" },
        ]}
        next={{
          label: "Volver a crecer",
          text: "Este logro queda en tu historial y fortalece tu recorrido en LUFT.",
          icon: "trending_up",
        }}
      >
        <Button variant="white" onClick={() => setView({ kind: "list" })}>
          Ir a Mis proyectos
        </Button>
      </Celebration>
    );
  }

  if (view.kind === "create") {
    return (
      <CreateProjectWizard
        initialKind={view.initialKind}
        view={data}
        canOpenRoute={Boolean(route.data?.route.canStartNewRoute)}
        allowedKinds={route.data?.category.projectKinds ?? null}
        onBack={() => setView({ kind: "list" })}
        onCreated={(next, createdProject) => {
          applied(next);
          setView({ kind: "created", project: createdProject });
        }}
      />
    );
  }

  const selectedProject =
    view.kind === "detail" ? data.projects.find((p) => p.id === view.projectId) ?? null : null;

  const modals = (
    <>
      {modal?.kind === "manage" && (
        <Sheet title="Gestionar proyecto" onClose={() => setModal(null)}>
          <SheetHead title={modal.project.title}>
            {modal.project.kindLabel} · meta para {fmtMonth(modal.project.targetDate)}
          </SheetHead>
          <div className="l-stack">
            {modal.project.status !== "COMPLETED" && (
              <button
                type="button"
                className="v2-mini"
                style={{ justifyContent: "space-between", padding: "12px 14px" }}
                onClick={() => setModal({ kind: "edit", project: modal.project })}
              >
                <strong>Editar proyecto</strong>
                <Icon name="description" size={18} />
              </button>
            )}
            {modal.project.status === "ACTIVE" && (
              <button
                type="button"
                className="v2-mini"
                style={{ justifyContent: "space-between", padding: "12px 14px" }}
                disabled={action.busy}
                onClick={() =>
                  mutate(
                    () => send<ProjectsView>("PATCH", `/luft/projects/${modal.project.id}`, { status: "PAUSED" }),
                    "Proyecto en pausa.",
                  )
                }
              >
                <strong>Pausar proyecto</strong>
                <Icon name="pause" size={18} />
              </button>
            )}
            {modal.project.status === "PAUSED" && (
              <button
                type="button"
                className="v2-mini"
                style={{ justifyContent: "space-between", padding: "12px 14px" }}
                disabled={action.busy}
                onClick={() =>
                  mutate(
                    () => send<ProjectsView>("PATCH", `/luft/projects/${modal.project.id}`, { status: "ACTIVE" }),
                    "Proyecto reanudado.",
                  )
                }
              >
                <strong>Reanudar proyecto</strong>
                <Icon name="play_arrow_fill" size={18} />
              </button>
            )}
            {modal.project.status !== "COMPLETED" && (
              <button
                type="button"
                className="v2-mini ok"
                style={{ justifyContent: "space-between", padding: "12px 14px" }}
                disabled={action.busy}
                onClick={() =>
                  mutate(
                    () => send<ProjectsView>("PATCH", `/luft/projects/${modal.project.id}`, { status: "COMPLETED" }),
                    "¡Proyecto cumplido!",
                    (next) => {
                      const updated = next.projects.find((p) => p.id === modal.project.id) ?? modal.project;
                      setView({ kind: "completed", project: updated });
                    },
                  )
                }
              >
                <strong>Marcar como cumplido</strong>
                <Icon name="check_circle" size={18} />
              </button>
            )}
            {modal.project.status === "COMPLETED" && (
              <button
                type="button"
                className="v2-mini"
                style={{ justifyContent: "space-between", padding: "12px 14px" }}
                disabled={action.busy}
                onClick={() =>
                  mutate(
                    () => send<ProjectsView>("PATCH", `/luft/projects/${modal.project.id}`, { status: "ACTIVE" }),
                    "Proyecto reabierto.",
                  )
                }
              >
                <strong>Reabrir proyecto</strong>
                <Icon name="sync" size={18} />
              </button>
            )}
            <button
              type="button"
              className="v2-mini danger"
              style={{ justifyContent: "space-between", padding: "12px 14px" }}
              onClick={() => setModal({ kind: "delete", project: modal.project })}
            >
              <strong>Eliminar proyecto</strong>
              <Icon name="delete" size={18} />
            </button>
          </div>
        </Sheet>
      )}
      {modal?.kind === "edit" && (
        <EditProjectSheet
          project={modal.project}
          view={data}
          onClose={() => setModal(null)}
          onSaved={applied}
        />
      )}
      {modal?.kind === "save" && (
        <SavingsSheet
          project={modal.project}
          onClose={() => setModal(null)}
          onSaved={applied}
        />
      )}
      {modal?.kind === "delete" && (
        <ConfirmSheet
          title={`¿Eliminar «${modal.project.title}»?`}
          confirm="Sí, eliminar proyecto"
          danger
          busy={action.busy}
          failure={action.failure}
          onClose={() => setModal(null)}
          onConfirm={() =>
            mutate(
              () => send<ProjectsView>("DELETE", `/luft/projects/${modal.project.id}`),
              "Proyecto eliminado.",
              () => setView({ kind: "list" }),
            )
          }
        >
          <p>Se borra el plan de este proyecto. Tus ahorros reales, tu ruta y tu perfil no cambian.</p>
        </ConfirmSheet>
      )}
    </>
  );

  if (view.kind === "detail" && selectedProject) {
    const p = selectedProject;
    const { plan } = p;
    const badge = planStatus(p);
    const completed = p.status === "COMPLETED";
    const history = p.savingsHistory ?? [];

    return (
      <Screen className="v2-wide">
        <Header
          back
          onBack={() => setView({ kind: "list" })}
          title={p.title}
          subtitle={`${p.kindLabel} · ${completed && p.completedAt ? `cumplido el ${fmtDate(p.completedAt)}` : `meta para ${fmtMonth(p.targetDate)}`}`}
          action={
            <button
              type="button"
              className="l-round light"
              aria-label="Gestionar proyecto"
              onClick={() => setModal({ kind: "manage", project: p })}
            >
              ···
            </button>
          }
        />
        <div className="l-body">
          {action.failure && !modal && <Alert>{action.failure}</Alert>}
          <div className="v2-cols">
            <div className="v2-main">
              <Card>
                <div className="v2-card-head">
                  <div>
                    <span className="l-overline">Progreso</span>
                    <div className="v2-big">
                      <strong>{plan.progressPercent}%</strong>
                      <span>{cop(p.savedCOP)} ahorrados de {cop(p.targetCOP)}</span>
                    </div>
                  </div>
                  <StatusChip tone={badge.tone}>{badge.label}</StatusChip>
                </div>
                <Bar value={plan.progressPercent} tone={p.status === "PAUSED" ? "amber" : "green"} label={`Avance de ${p.title}`} />
                {!completed && (
                  <Facts
                    items={[
                      { label: "Te faltan", value: cop(plan.remainingCOP) },
                      { label: "Quedan", value: plural(plan.monthsRemaining, "mes", "meses") },
                    ]}
                  />
                )}
                {p.status === "ACTIVE" && (
                  <Button icon="add" onClick={() => setModal({ kind: "save", project: p })}>
                    Registrar ahorro
                  </Button>
                )}
                {p.status === "PAUSED" && (
                  <Button
                    variant="secondary"
                    disabled={action.busy}
                    onClick={() =>
                      mutate(
                        () => send<ProjectsView>("PATCH", `/luft/projects/${p.id}`, { status: "ACTIVE" }),
                        "Proyecto reanudado.",
                      )
                    }
                  >
                    Reanudar proyecto
                  </Button>
                )}
              </Card>

              {!completed && (
                <Card>
                  <div className="v2-card-head">
                    <div>
                      <h3>Tu plan</h3>
                      <p className="l-small">
                        {cop(plan.requiredMonthlySavingCOP)} al mes hasta {fmtMonth(p.targetDate)}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="l-link-button"
                      onClick={() => setModal({ kind: "edit", project: p })}
                    >
                      Editar plan
                    </button>
                  </div>
                  <Facts
                    items={[
                      { label: "Necesitas", value: cop(plan.requiredMonthlySavingCOP) },
                      {
                        label: "Tu capacidad",
                        value: plan.declaredCapacityCOP != null ? cop(plan.declaredCapacityCOP) : "—",
                      },
                    ]}
                  />
                  <Tip
                    tone={plan.feasible === true ? "green" : plan.feasible === false ? "amber" : ""}
                    icon={plan.feasible === true ? "check_circle" : plan.feasible === false ? "warning" : "info"}
                    title={
                      plan.feasible === true
                        ? "Te alcanza"
                        : plan.feasible === false
                          ? "Necesita ajuste"
                          : "Aún no podemos evaluar tu plan"
                    }
                  >
                    {plan.message}
                  </Tip>
                </Card>
              )}
            </div>

            <aside className="v2-side">
              <Card>
                <div className="v2-card-head">
                  <div>
                    <h3>Ciclo del proyecto</h3>
                    <p className="l-small">{p.cycle.label}</p>
                  </div>
                </div>
                <Steps items={p.cycle.steps} label={`Ciclo de ${p.title}`} />
                {p.recommendedModules.length > 0 && (
                  <Fold summary={`Qué aprender (${p.recommendedModules.filter((m) => m.completed).length} de ${p.recommendedModules.length})`}>
                    <div className="l-list" style={{ margin: "0 -16px" }}>
                      {p.recommendedModules.map((module) => (
                        <Link key={module.slug} href={module.href}>
                          <span className={`l-lesson-num ${module.completed ? "done" : ""}`}>
                            {module.completed ? <Icon name="check" size={14} /> : <Icon name="school" size={14} />}
                          </span>
                          <span className="l-grow">
                            <strong>{module.title}</strong>
                            <small>{module.completed ? "Módulo completado" : "Módulo recomendado"}</small>
                          </span>
                          <Icon name="chevron_right" />
                        </Link>
                      ))}
                    </div>
                  </Fold>
                )}
              </Card>

              <Card>
                <div className="v2-card-head">
                  <h3>Historial de ahorro</h3>
                </div>
                {history.length === 0 ? (
                  <p className="l-muted">
                    {p.savedCOP > 0
                      ? `Ya tenías ahorrado ${cop(p.savedCOP)} al crear el proyecto.`
                      : "Aún no has registrado ahorros en este proyecto."}
                  </p>
                ) : (
                  <div className="l-list" style={{ margin: "0 -16px" }}>
                    {history.map((entry) => (
                      <div key={entry.id}>
                        <span className="l-grow">
                          <strong>{entry.kind === "INITIAL" ? "Ya tenías ahorrado" : "Ahorro registrado"}</strong>
                          <small>{fmtDate(entry.at)}</small>
                        </span>
                        <span style={{ fontWeight: 600 }}>
                          {entry.kind === "INITIAL" ? cop(entry.amountCOP) : `+${cop(entry.amountCOP)}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </aside>
          </div>
        </div>
        {modals}
      </Screen>
    );
  }

  const active = data.projects.filter((project) => project.status === "ACTIVE");
  const paused = data.projects.filter((project) => project.status === "PAUSED");
  const done = data.projects.filter((project) => project.status === "COMPLETED");
  const totalSaved = active.reduce((sum, p) => sum + p.savedCOP, 0);
  const totalTarget = active.reduce((sum, p) => sum + p.targetCOP, 0);
  const totalPct = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;

  return (
    <Screen className="v2-wide">
      <Header
        back="/app"
        title="Mis proyectos"
        subtitle={
          data.projects.length === 0
            ? "Ponle nombre, monto y fecha a tus metas"
            : `${active.length} ${active.length === 1 ? "activo" : "activos"}${paused.length ? ` · ${paused.length} pausado` : ""}${done.length ? ` · ${done.length} cumplido` : ""}`
        }
      />
      <div className="l-body">
        {action.failure && !modal && <Alert>{action.failure}</Alert>}

        {data.projects.length === 0 ? (
          <div className="l-stack">
            <Card>
              <div className="v2-card-head">
                <div>
                  <h3>¿Qué quieres lograr?</h3>
                  <p className="l-small">
                    Un carro, tu vivienda, unas vacaciones o tu negocio: ponle monto y fecha, y te mostramos cuánto ahorrar al mes.
                  </p>
                </div>
              </div>
              <div className="v2-kinds">
                {data.kinds.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setView({ kind: "create", initialKind: item.code })}
                  >
                    <Icon name={KIND_ICON[item.code] ?? "flag"} />
                    {item.label}
                  </button>
                ))}
              </div>
            </Card>

            <Card>
              <div className="v2-card-head">
                <h3>Así funciona</h3>
              </div>
              <div className="l-stack">
                <div className="l-row">
                  <span className="v2-credit-row" style={{ padding: 0 }}><span className="n">1</span></span>
                  <div>
                    <strong style={{ fontSize: 14 }}>Defines tu meta</strong>
                    <p className="l-small">Qué quieres, cuánto cuesta y para cuándo.</p>
                  </div>
                </div>
                <div className="l-row">
                  <span className="v2-credit-row" style={{ padding: 0 }}><span className="n">2</span></span>
                  <div>
                    <strong style={{ fontSize: 14 }}>Te mostramos tu plan</strong>
                    <p className="l-small">Cuánto ahorrar al mes y si tu capacidad lo cubre.</p>
                  </div>
                </div>
                <div className="l-row">
                  <span className="v2-credit-row" style={{ padding: 0 }}><span className="n">3</span></span>
                  <div>
                    <strong style={{ fontSize: 14 }}>Avanzas y aprendes</strong>
                    <p className="l-small">Registras tus ahorros y tomas las lecciones que te acercan.</p>
                  </div>
                </div>
              </div>
            </Card>

            <p className="l-fine">
              Cada proyecto abre un ciclo: aprender, demostrar, acceder y volver a crecer, siempre con tu consentimiento.
            </p>
          </div>
        ) : (
          <div className="l-stack">
            {active.length > 0 && (
              <Card>
                <span className="l-small">Llevas ahorrado</span>
                <div className="l-row" style={{ gap: 8, alignItems: "baseline", flexWrap: "wrap" }}>
                  <strong style={{ fontSize: 30, lineHeight: "36px", fontWeight: 700 }}>{cop(totalSaved)}</strong>
                  <span className="l-small">de {cop(totalTarget)}</span>
                </div>
                <Bar value={totalPct} tone="blue" label="Ahorro total de proyectos activos" />
                <p className="l-small">{totalPct}% de tus proyectos activos</p>
              </Card>
            )}

            <div className="l-section-title">
              <h2>Activos</h2>
              <button
                type="button"
                onClick={() => setView({ kind: "create", initialKind: null })}
              >
                + Nuevo
              </button>
            </div>

            {active.length === 0 ? (
              <Card>
                <p className="l-muted">No tienes proyectos activos en este momento.</p>
              </Card>
            ) : (
              <div className="v2-grid2">
                {active.map((project) => (
                  <ProjectSummaryCard
                    key={project.id}
                    project={project}
                    onOpen={() => setView({ kind: "detail", projectId: project.id })}
                  />
                ))}
              </div>
            )}

            {paused.length > 0 && (
              <>
                <strong style={{ fontSize: 16, marginTop: 8 }}>Pausados</strong>
                <div className="v2-grid2">
                  {paused.map((project) => (
                    <ProjectSummaryCard
                      key={project.id}
                      project={project}
                      onOpen={() => setView({ kind: "detail", projectId: project.id })}
                    />
                  ))}
                </div>
              </>
            )}

            {done.length > 0 && (
              <>
                <div className="l-section-title" style={{ marginTop: 8 }}><h2>Cumplidos</h2></div>
                <div className="v2-grid2">
                  {done.map((project) => (
                    <ProjectSummaryCard
                      key={project.id}
                      project={project}
                      onOpen={() => setView({ kind: "detail", projectId: project.id })}
                    />
                  ))}
                </div>
              </>
            )}

            <div style={{ marginTop: 8 }}>
              <Button icon="add" onClick={() => setView({ kind: "create", initialKind: null })}>
                Crear un proyecto
              </Button>
            </div>
          </div>
        )}
      </div>
      {modals}
    </Screen>
  );
}

function ProjectSummaryCard({ project, onOpen }: { project: LifeProject; onOpen: () => void }) {
  const badge = planStatus(project);
  const completed = project.status === "COMPLETED";
  if (completed) {
    return (
      <button type="button" className="l-card-row" style={{ width: "100%", textAlign: "left" }} onClick={onOpen}>
        <span className="l-icon-box round green"><Icon name="check_circle" size={20} /></span>
        <span className="l-grow">
          <strong>{project.title}</strong>
          <small>{cop(project.targetCOP)} · cumplido{project.completedAt ? ` el ${fmtDate(project.completedAt)}` : ""}</small>
        </span>
        <Icon name="chevron_right" size={18} />
      </button>
    );
  }
  return (
    <button
      type="button"
      className="l-card"
      style={{ textAlign: "left", cursor: "pointer", width: "100%", gap: 12 }}
      onClick={onOpen}
    >
      <div className="v2-project-head">
        <span className="l-icon-box"><Icon name={KIND_ICON[project.kind] ?? "flag"} size={20} /></span>
        <div className="l-grow">
          <h3>{project.title}</h3>
          <p className="l-small">
            {project.kindLabel} · {fmtMonth(project.targetDate)}
          </p>
        </div>
        <StatusChip tone={badge.tone}>{badge.label}</StatusChip>
      </div>
      <div className="v2-goal">
        <div className="l-row between">
          <div className="l-row" style={{ gap: 6, alignItems: "baseline" }}>
            <strong style={{ fontSize: 18, fontWeight: 700 }}>{cop(project.savedCOP)}</strong>
            <span className="l-small">de {cop(project.targetCOP)}</span>
          </div>
          <strong style={{ fontSize: 14, fontWeight: 700 }}>{project.plan.progressPercent}%</strong>
        </div>
        <Bar value={project.plan.progressPercent} tone={project.status === "PAUSED" ? "amber" : "blue"} label={project.title} />
      </div>
      {project.status === "ACTIVE" && (
        <p className="l-small l-row" style={{ gap: 6, color: project.plan.feasible === false ? "var(--l-amber-500)" : "var(--l-green-500)", fontWeight: 500 }}>
          <Icon name={project.plan.feasible === false ? "warning" : "check_circle"} size={15} />
          <span>
            {project.plan.feasible === false
              ? `Necesitas ${cop(project.plan.requiredMonthlySavingCOP)} al mes · revisa tu plan`
              : `${cop(project.plan.requiredMonthlySavingCOP)} al mes${project.plan.feasible === true ? " · tu capacidad lo cubre" : ""}`}
          </span>
        </p>
      )}
    </button>
  );
}

function CreateProjectWizard({
  initialKind,
  view,
  canOpenRoute,
  allowedKinds,
  onBack,
  onCreated,
}: {
  initialKind: ProjectKind | null;
  view: ProjectsView;
  canOpenRoute: boolean;
  allowedKinds: string[] | null;
  onBack: () => void;
  onCreated: (next: ProjectsView, project: LifeProject) => void;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [kind, setKind] = useState<ProjectKind | null>(initialKind);
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState<number | null>(null);
  const [saved, setSaved] = useState<number | null>(null);
  const [date, setDate] = useState("");
  const [capacity, setCapacity] = useState<number | null>(view.profileCapacityCOP);
  const [openRoute, setOpenRoute] = useState(false);
  const action = useAction();

  const remaining = Math.max(0, (target ?? 0) - (saved ?? 0));
  const months = date ? monthsBetween(date) : 1;
  const requiredMonthly = Math.ceil(remaining / months);
  const cap = capacity ?? view.profileCapacityCOP;
  const reaches = cap != null && cap > 0 ? requiredMonthly <= cap : null;
  const diff = cap != null ? cap - requiredMonthly : 0;
  const neededMonths = cap && cap > 0 ? Math.ceil(remaining / cap) : null;
  const suggestedISO = neededMonths ? addMonthsISO(neededMonths) : null;

  const step1Valid =
    Boolean(kind) && title.trim().length >= 3 && Boolean(target && target > 0) && Boolean(date) && (saved ?? 0) <= (target ?? 0);

  const create = () =>
    action.run(async () => {
      try {
        const next = await send<ProjectsView>("POST", "/luft/projects", {
          kind,
          title: title.trim(),
          targetCOP: target,
          savedCOP: saved ?? 0,
          ...(capacity != null ? { monthlyCapacityCOP: capacity } : {}),
          targetDate: date,
          openRoute,
        });
        const created = next.projects[0];
        if (created) onCreated(next, created);
      } catch (cause) {
        if (errorCode(cause) === "route_in_progress") setOpenRoute(false);
        throw cause;
      }
    });

  if (step === 1) {
    return (
      <Screen className="v2-wide">
        <Header
          back
          onBack={onBack}
          progress={50}
          step="Paso 1 de 2 · Tu meta"
          title="Nuevo proyecto"
          subtitle="¿Qué quieres lograr?"
        />
        <div className="l-body">
          <Card>
            <div className="v2-form">
              <div className="v2-kinds" role="radiogroup" aria-label="Tipo de proyecto">
                {view.kinds.map((item) => (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={kind === item.code}
                    key={item.code}
                    onClick={() => setKind(item.code)}
                  >
                    <Icon name={KIND_ICON[item.code] ?? "flag"} />
                    {item.label}
                  </button>
                ))}
              </div>
              {kind && allowedKinds && !allowedKinds.includes(kind) && (
                <span className="l-hint">Tu categoría actual no se enfoca en este tipo de proyecto, pero puedes crearlo igual.</span>
              )}
              <Field label="Nombre del proyecto" valid={title.trim().length >= 3}>
                <input
                  value={title}
                  maxLength={160}
                  placeholder="Ej.: Mi primer carro"
                  onChange={(event) => setTitle(event.target.value)}
                />
              </Field>
              <Labeled label="¿Cuánto necesitas?">
                <MoneyInput label="¿Cuánto necesitas?" value={target} onChange={setTarget} />
              </Labeled>
              <Labeled
                label={<>Ya tengo ahorrado <span className="v2-optional">(opcional)</span></>}
                hint={(saved ?? 0) > (target ?? 0) && target ? "No puede superar el monto del proyecto." : undefined}
              >
                <MoneyInput label="Ya tengo ahorrado" value={saved} onChange={setSaved} placeholder="$ 0" />
              </Labeled>
              <Field label="¿Para cuándo?">
                <input type="date" value={date} min={todayISO()} onChange={(event) => setDate(event.target.value)} />
              </Field>
              {target && target > 0 && (
                <div className="l-row between">
                  <span className="l-small">Te faltan</span>
                  <strong>{cop(remaining)}</strong>
                </div>
              )}
            </div>
          </Card>
          <Button arrow disabled={!step1Valid} onClick={() => setStep(2)}>
            Ver mi plan
          </Button>
        </div>
      </Screen>
    );
  }

  return (
    <Screen className="v2-wide">
      <Header
        back
        onBack={() => setStep(1)}
        progress={100}
        step="Paso 2 de 2 · Tu plan"
        title="Nuevo proyecto"
        subtitle="Tu plan"
      />
      <div className="l-body">
        <Card>
          <div className="v2-card-head">
            <div>
              <span className="l-overline">Ahorro mensual necesario</span>
              <div className="v2-big">
                <strong>{cop(requiredMonthly)}</strong>
                <span>al mes durante {plural(months, "mes", "meses")}</span>
              </div>
            </div>
            {reaches !== null && (
              <Chip tone={reaches ? "green" : "amber"}>{reaches ? "Te alcanza" : "No alcanza"}</Chip>
            )}
          </div>
          <Facts
            items={[
              { label: "Necesitas", value: cop(requiredMonthly) },
              { label: "Tu capacidad", value: cap != null ? cop(cap) : "Sin definir" },
            ]}
          />
          {reaches === true && (
            <Tip tone="green" icon="check_circle" title="Tu capacidad lo cubre">
              Te sobran {cop(diff)} al mes para imprevistos.
            </Tip>
          )}
          {reaches === false && cap != null && (
            <Tip tone="amber" icon="warning" title="Con tu capacidad no alcanza">
              Con tu capacidad te faltan {cop(Math.abs(diff))} cada mes.
            </Tip>
          )}
          <Labeled
            label={<>Tu capacidad mensual <span className="v2-optional">(opcional)</span></>}
            hint={view.profileCapacityCOP != null ? `De tu perfil: ${cop(view.profileCapacityCOP)}. Puedes ajustarla aquí.` : "Escribe cuánto puedes ahorrar al mes."}
          >
            <MoneyInput label="Tu capacidad mensual" value={capacity} onChange={setCapacity} />
          </Labeled>
        </Card>

        {reaches === false && suggestedISO && (
          <Card>
            <div className="v2-card-head">
              <h3>Para que te alcance</h3>
            </div>
            <div className="l-stack">
              <button
                type="button"
                className="v2-mini"
                style={{ justifyContent: "space-between", padding: "12px 14px" }}
                onClick={() => setDate(suggestedISO)}
              >
                <span className="l-stack" style={{ gap: 2, textAlign: "left" }}>
                  <strong>Mover la fecha a {fmtMonth(suggestedISO)}</strong>
                  <small className="l-small">Con tu capacidad de {cop(cap!)} al mes</small>
                </span>
                <Icon name="calendar_today" size={18} />
              </button>
              <button
                type="button"
                className="v2-mini ghost"
                style={{ justifyContent: "space-between", padding: "12px 14px" }}
                onClick={() => setStep(1)}
              >
                <span className="l-stack" style={{ gap: 2, textAlign: "left" }}>
                  <strong>Ajustar el monto o lo ahorrado</strong>
                  <small className="l-small">Vuelve al paso anterior</small>
                </span>
                <Icon name="arrow_back" size={18} />
              </button>
            </div>
            <p className="l-small">También puedes crearlo así y ajustarlo después.</p>
          </Card>
        )}

        {canOpenRoute && (
          <Card>
            <Checkbox checked={openRoute} onChange={setOpenRoute}>
              Abrir una ruta nueva para este proyecto (tu ruta actual se cierra y queda en tu historial).
            </Checkbox>
          </Card>
        )}

        {action.failure && <Alert>{action.failure}</Alert>}
        <Button disabled={action.busy} onClick={create}>
          {action.busy ? "Creando proyecto…" : "Crear proyecto"}
        </Button>
      </div>
    </Screen>
  );
}

function EditProjectSheet({
  project,
  view,
  onClose,
  onSaved,
}: {
  project: LifeProject;
  view: ProjectsView;
  onClose: () => void;
  onSaved: (next: ProjectsView, message: string) => void;
}) {
  const [title, setTitle] = useState(project.title);
  const [target, setTarget] = useState<number | null>(project.targetCOP);
  const [saved, setSaved] = useState<number | null>(project.savedCOP);
  const [capacity, setCapacity] = useState<number | null>(project.monthlyCapacityCOP);
  const [date, setDate] = useState(project.targetDate);
  const action = useAction();
  const valid = title.trim().length >= 3 && Boolean(target && target > 0) && Boolean(date) && (saved ?? 0) <= (target ?? 0);

  const save = () =>
    action.run(async () => {
      onSaved(
        await send<ProjectsView>("PATCH", `/luft/projects/${project.id}`, {
          title: title.trim(),
          targetCOP: target,
          savedCOP: saved ?? 0,
          monthlyCapacityCOP: capacity,
          targetDate: date,
        }),
        "Proyecto actualizado.",
      );
    });

  return (
    <Sheet title="Editar proyecto" onClose={onClose}>
      <SheetHead title="Editar proyecto">
        Ajusta el monto, la fecha o tu capacidad para recalcular tu plan.
      </SheetHead>
      <div className="v2-form">
        <Field label="Nombre del proyecto" valid={title.trim().length >= 3}>
          <input value={title} maxLength={160} onChange={(event) => setTitle(event.target.value)} />
        </Field>
        <Labeled label="¿Cuánto necesitas?">
          <MoneyInput label="¿Cuánto necesitas?" value={target} onChange={setTarget} />
        </Labeled>
        <Labeled
          label="Ya tengo ahorrado"
          hint={(saved ?? 0) > (target ?? 0) && target ? "No puede superar el monto del proyecto." : undefined}
        >
          <MoneyInput label="Ya tengo ahorrado" value={saved} onChange={setSaved} placeholder="$ 0" />
        </Labeled>
        <Field label="¿Para cuándo?">
          <input type="date" value={date} min={todayISO()} onChange={(event) => setDate(event.target.value)} />
        </Field>
        <Labeled
          label={<>Puedo ahorrar al mes <span className="v2-optional">(opcional)</span></>}
          hint={view.profileCapacityCOP != null ? `De tu perfil: ${cop(view.profileCapacityCOP)}.` : undefined}
        >
          <MoneyInput label="Puedo ahorrar al mes" value={capacity} onChange={setCapacity} />
        </Labeled>
      </div>
      {action.failure && <Alert>{action.failure}</Alert>}
      <Button disabled={!valid || action.busy} onClick={save}>
        {action.busy ? "Guardando…" : "Guardar cambios"}
      </Button>
      <button type="button" className="l-link-button" onClick={onClose}>Cancelar</button>
    </Sheet>
  );
}

function SavingsSheet({
  project,
  onClose,
  onSaved,
}: {
  project: LifeProject;
  onClose: () => void;
  onSaved: (next: ProjectsView, message: string) => void;
}) {
  const [saved, setSaved] = useState<number | null>(project.savedCOP);
  const action = useAction();
  const nextAmount = saved ?? 0;
  const pct = project.targetCOP > 0 ? Math.min(100, Math.round((nextAmount / project.targetCOP) * 100)) : 0;
  const remaining = Math.max(0, project.targetCOP - nextAmount);

  const save = () =>
    action.run(async () =>
      onSaved(
        await send<ProjectsView>("PATCH", `/luft/projects/${project.id}`, { savedCOP: nextAmount }),
        "Ahorro actualizado.",
      ),
    );

  return (
    <Sheet title="Registrar ahorro" onClose={onClose}>
      <SheetHead title="Registrar ahorro">
        {project.title} · llevas {cop(project.savedCOP)} de {cop(project.targetCOP)}
      </SheetHead>
      <Labeled
        label="Total ahorrado hoy"
        hint={nextAmount > project.targetCOP ? "No puede superar el monto del proyecto." : undefined}
      >
        <MoneyInput label="Total ahorrado hoy" value={saved} onChange={setSaved} placeholder="$ 0" />
      </Labeled>
      <Card className="tight">
        <span className="l-small">Con este ahorro llegas a</span>
        <strong style={{ fontSize: 18 }}>
          {cop(nextAmount)} · {pct}%
        </strong>
        <span className="l-small">Te faltarán {cop(remaining)}.</span>
      </Card>
      <p className="l-small">Registra lo que ya ahorraste por tu cuenta: así seguimos tu avance.</p>
      {action.failure && <Alert>{action.failure}</Alert>}
      <Button disabled={nextAmount > project.targetCOP || action.busy} onClick={save}>
        {action.busy ? "Guardando…" : "Guardar ahorro"}
      </Button>
      <button type="button" className="l-link-button" onClick={onClose}>Cancelar</button>
    </Sheet>
  );
}
