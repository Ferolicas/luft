"use client";

import Link from "next/link";
import { useState } from "react";
import { useLuft } from "@/components/luft/shell";
import { Alert, Button, Card, Chip, Header, Icon, OptionCard, Screen, Sheet, Tip, type IconName } from "@/components/luft/ui";
import { PageState, SectionTitle, SheetHead, StatusChip } from "@/components/luft/v2/kit";
import { api } from "@/lib/api";
import { EXPERIENCE, GOALS } from "@/lib/classification";
import { isYouthGoal, MOMENTS, type LifeMoment } from "@/lib/experience";
import type { CreditExperience, Goal } from "@/lib/journey";
import { fmtDate, send, useAction, useResource } from "@/lib/v2/api";
import type { RouteOverview } from "@/lib/v2/types";

const STAGE_STATUS = { DONE: ["green", "Completada"], CURRENT: ["blue", "En progreso"], PENDING: ["", "Pendiente"] } as const;
const STAGE_ICONS: Record<string, IconName> = {
  CONOCETE: "person",
  FORMALIZATE: "description",
  PREPARATE: "school",
  DEMUESTRA: "credit_card",
  AVANZA: "account_balance",
};

const ROUTE_TOOLS: Array<{ href: string; icon: IconName; label: string }> = [
  { href: "/app/formalizacion", icon: "account_balance", label: "Formalización" },
  { href: "/app/finanzas", icon: "account_balance_wallet", label: "Mis finanzas" },
  { href: "/app/familia", icon: "group", label: "LUFT Familia" },
  { href: "/app/proyectos", icon: "bookmark", label: "Mis proyectos" },
  { href: "/app/oportunidades", icon: "trending_up", label: "Oportunidades" },
  { href: "/app/perfil/privacidad", icon: "verified_user", label: "Privacidad" },
];

export default function RoutePage() {
  const { reload: reloadDashboard, notify } = useLuft();
  const route = useResource<RouteOverview>("/luft/route");
  const [classifyOpen, setClassifyOpen] = useState(false);

  const data = route.data;
  if (!data) return <PageState title="Mi ruta" back="/app" failure={route.failure} onRetry={route.reload} label="Trazando tu ruta…" />;

  const { category, archetype, nextStep } = data;
  const currentIdx = Math.max(0, data.stages.findIndex((stage) => stage.status === "CURRENT"));
  const current = data.stages[currentIdx] ?? data.stages[0];
  const waitingItem = current?.items.find((item) => item.waiting);
  const lastHistory = data.history[data.history.length - 1];

  return (
    <Screen>
      <Header back="/app" title="Mi ruta" subtitle="Tu camino hacia tu primer crédito bancario." />
      <div className="l-body" style={{ gap: 20 }}>
        <Card>
          <div className="l-row between" style={{ alignItems: "flex-start" }}>
            <div>
              <span className="l-small">Estás en la etapa {currentIdx + 1} de {data.stages.length}</span>
              <h2 style={{ fontSize: 24, lineHeight: "30px", fontWeight: 700, marginTop: 2 }}>{current?.title ?? data.route.stageLabel}</h2>
            </div>
            <div style={{ textAlign: "right" }}>
              <strong style={{ display: "block", fontSize: 20, lineHeight: "24px", color: "var(--l-blue-500)" }}>{data.route.progressPercent}%</strong>
              <span className="l-small">de tu ruta</span>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: `repeat(${data.stages.length}, minmax(0, 1fr))`, gap: 6 }}>
            {data.stages.map((stage, idx) => {
              const fill = idx < currentIdx ? 100 : idx === currentIdx ? Math.max(15, Math.min(100, data.route.progressPercent)) : 0;
              return (
                <div key={stage.key} className="l-stack" style={{ gap: 6 }}>
                  <div style={{ height: 6, borderRadius: 999, background: "var(--l-n-200)", overflow: "hidden" }}>
                    <i style={{ display: "block", height: "100%", width: `${fill}%`, borderRadius: 999, background: "var(--l-blue-500)" }} />
                  </div>
                  <span style={{ fontSize: 11, lineHeight: "14px", color: idx === currentIdx ? "var(--l-blue-500)" : "var(--l-n-600)", fontWeight: idx === currentIdx ? 600 : 400, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {stage.title}
                  </span>
                </div>
              );
            })}
          </div>

          {waitingItem && (
            <>
              <hr className="l-divider" />
              <div className="l-row" style={{ gap: 12, alignItems: "flex-start" }}>
                <span className="l-icon-box amber" style={{ width: 32, height: 32, borderRadius: 999 }}><Icon name="schedule" size={16} /></span>
                <div className="l-grow">
                  <strong style={{ display: "block", fontSize: 14, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    Consultando tu historial en centrales
                  </strong>
                  <small className="l-small">
                    {waitingItem.detail || `Es la última tarea de ${current.title}. Te avisamos cuando esté lista; no tienes que hacer nada.`}
                  </small>
                </div>
              </div>
            </>
          )}
        </Card>

        <section className="l-stack">
          <SectionTitle>Herramientas de tu ruta</SectionTitle>
          <nav className="v2-tools3" aria-label="Herramientas de tu ruta">
            {ROUTE_TOOLS.map((tool) => (
              <Link key={tool.href} href={tool.href}>
                <span className="ico"><Icon name={tool.icon} size={18} /></span>
                <span>{tool.label}</span>
              </Link>
            ))}
          </nav>
        </section>

        <section className="l-stack">
          <SectionTitle>Tu siguiente paso</SectionTitle>
          {nextStep ? (
            <Card>
              <div className="l-row" style={{ gap: 12, alignItems: "flex-start" }}>
                <span className="l-icon-box" style={{ width: 44, height: 44, borderRadius: 12 }}><Icon name="work" size={22} /></span>
                <h3 style={{ fontSize: 18, lineHeight: "24px", fontWeight: 600 }}>{nextStep.title}</h3>
              </div>
              <p className="l-muted" style={{ lineHeight: "20px" }}>
                {nextStep.description || "Mientras validamos tu historial, adelanta tu siguiente paso para construir evidencias financieras."}
              </p>
              {nextStep.key === "classification"
                ? <Button arrow onClick={() => setClassifyOpen(true)}>Responder dos preguntas</Button>
                : <Button arrow href={nextStep.href}>Empezar</Button>}
            </Card>
          ) : (
            <Tip tone="green" icon="check_circle" title="Vas al día con tu ruta">
              No tienes pasos pendientes en este momento. Tu ruta sigue activa: cada proyecto abre un nuevo ciclo.
            </Tip>
          )}
        </section>

        <section className="l-stack">
          <div className="l-section-title">
            <h2>Tu perfil en la ruta</h2>
            <Link href="/app/ruta/perfil">¿Qué significa?</Link>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Link href="/app/ruta/perfil" className="l-card" style={{ padding: 16, gap: 12, borderRadius: 20 }}>
              <div className="l-row between">
                <span className="l-icon-box" style={{ width: 34, height: 34, borderRadius: 999 }}><Icon name="workspace_premium" size={16} /></span>
                <Icon name="chevron_right" size={18} />
              </div>
              <div>
                <span className="l-small">Categoría</span>
                <strong style={{ display: "block", fontSize: 15, fontWeight: 700, marginTop: 2 }}>{category.brand}</strong>
              </div>
              <Chip icon="lock">{data.route.categoryLocked ? "Fija" : "Editable"}</Chip>
            </Link>

            <Link href="/app/ruta/perfil" className="l-card" style={{ padding: 16, gap: 12, borderRadius: 20 }}>
              <div className="l-row between">
                <span className="l-icon-box" style={{ width: 34, height: 34, borderRadius: 999 }}><Icon name="person" size={16} /></span>
                <Icon name="chevron_right" size={18} />
              </div>
              <div>
                <span className="l-small">Arquetipo</span>
                <strong style={{ display: "block", fontSize: 15, fontWeight: 700, marginTop: 2 }}>{archetype?.name ?? "Por definir"}</strong>
              </div>
              <Chip tone="violet" icon="sync">Dinámico</Chip>
            </Link>
          </div>
        </section>

        <section className="l-stack">
          <SectionTitle>Las 5 etapas</SectionTitle>
          <div className="l-card-list">
            {data.stages.map((stage, index) => {
              const [tone, label] = STAGE_STATUS[stage.status];
              const done = stage.items.filter((i) => i.done).length;
              return (
                <Link key={stage.key} href={`/app/ruta/etapa/${stage.key.toLowerCase()}`} className="l-card-row">
                  <span className={`l-icon-box ${stage.status === "DONE" ? "green" : ""}`}>
                    <Icon name={STAGE_ICONS[stage.key] ?? "flag"} size={20} />
                  </span>
                  <span className="l-grow">
                    <strong>{index + 1}. {stage.title}</strong>
                    <small>{done} de {stage.items.length} tareas</small>
                  </span>
                  <StatusChip tone={tone}>{label}</StatusChip>
                  <Icon name="chevron_right" size={18} />
                </Link>
              );
            })}
          </div>
        </section>

        <section className="l-stack">
          <SectionTitle>Seguimiento</SectionTitle>
          <div className="l-card-list">
            <Link href="/app/ruta/seguimiento?tab=historial" className="l-card-row">
              <span className="l-icon-box"><Icon name="schedule" size={20} /></span>
              <span className="l-grow">
                <strong>Historial de tu ruta</strong>
                <small>{data.history.length} {data.history.length === 1 ? "hito" : "hitos"}{lastHistory ? ` · último el ${fmtDate(lastHistory.at)}` : ""}</small>
              </span>
              <Icon name="chevron_right" size={18} />
            </Link>
            <Link href="/app/ruta/seguimiento?tab=evidencias" className="l-card-row">
              <span className="l-icon-box"><Icon name="verified_user" size={20} /></span>
              <span className="l-grow">
                <strong>Evidencias de tu perfil</strong>
                <small>{data.evidence.verified} verificada{data.evidence.verified === 1 ? "" : "s"} · Tú controlas los permisos</small>
              </span>
              <Icon name="chevron_right" size={18} />
            </Link>
          </div>
        </section>
      </div>

      {classifyOpen && (
        <ClassifySheet
          onClose={() => setClassifyOpen(false)}
          onSaved={(next) => {
            route.setData(next);
            setClassifyOpen(false);
            notify("Clasificación guardada.");
            void reloadDashboard();
          }}
        />
      )}
    </Screen>
  );
}

function ClassifySheet({ onClose, onSaved }: { onClose: () => void; onSaved: (next: RouteOverview) => void }) {
  const [goal, setGoal] = useState<Goal | "">("");
  const [experience, setExperience] = useState<CreditExperience | "">("");
  const [moment, setMoment] = useState<LifeMoment | "">("");
  const save = useAction();
  const youth = isYouthGoal(goal || null);

  async function submit() {
    if (!goal || (!youth && !experience) || (youth && !moment)) return;
    const saved = await save.run(() =>
      send("PUT", "/luft/classification", {
        goal,
        creditExperience: youth ? "NONE" : experience,
        lifeMoment: youth ? moment : undefined,
      }).then(() => api<RouteOverview>("/luft/route"))
    );
    if (saved) onSaved(saved);
  }

  return (
    <Sheet onClose={onClose} title="Clasificación inicial">
      <SheetHead title="Dos preguntas rápidas" />
      <p className="l-muted">Con esto ubicamos tu arquetipo inicial.</p>
      <div className="l-stack">
        <strong style={{ fontSize: 14 }}>1. ¿Cuál es tu meta principal?</strong>
        {GOALS.map((g) => <OptionCard key={g.value} icon={g.icon} title={g.title} description={g.text} selected={goal === g.value} onSelect={() => setGoal(g.value)} />)}
      </div>
      {goal && (
        <div className="l-stack">
          <strong style={{ fontSize: 14 }}>{youth ? "2. ¿En qué momento estás?" : "2. ¿Cuál ha sido tu experiencia con el crédito?"}</strong>
          {youth
            ? MOMENTS.map((m) => <OptionCard key={m.value} icon={m.icon} title={m.title} description={m.text} selected={moment === m.value} onSelect={() => setMoment(m.value)} />)
            : EXPERIENCE.map((e) => <OptionCard key={e.value} icon={e.icon} title={e.title} description={e.text} selected={experience === e.value} onSelect={() => setExperience(e.value)} />)}
        </div>
      )}
      {save.failure && <Alert>{save.failure}</Alert>}
      <Button onClick={submit} disabled={save.busy || !goal || (!youth && !experience) || (youth && !moment)}>
        {save.busy ? "Guardando…" : "Guardar"}
      </Button>
    </Sheet>
  );
}
