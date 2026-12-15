"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Alert, Card, Header, Icon, Screen } from "@/components/luft/ui";
import { Empty, PageState, StatusChip } from "@/components/luft/v2/kit";
import { fmtDate, plural, useResource } from "@/lib/v2/api";
import type { EvidenceList, RouteOverview } from "@/lib/v2/types";

const STAGE_REASON: Record<string, string> = {
  account_created: "Creaste tu cuenta",
  classification_and_bureau_completed: "Completaste tu clasificación y tu consulta en centrales",
  formalization_started: "Empezaste tu formalización",
  formalization_settled: "Dejaste tu formalización al día",
  credit_1_requested: "Solicitaste tu crédito constructor 1",
  credit_1_active: "Tu crédito 1 quedó activo",
  credit_1_paid: "Terminaste de pagar tu crédito 1",
  final_profile_ready: "Tu perfil final quedó listo",
  matching_available: "Ya tienes oportunidades para revisar",
  life_project_started: "Creaste un proyecto de vida",
  passed_by_later_evidence: "Etapa superada por evidencias posteriores",
};
const EVIDENCE_STATUS = { VERIFIED: ["green", "Verificada"], DECLARED: ["blue", "Declarada"], PENDING: ["amber", "Pendiente"], EXPIRED: ["red", "Vencida"] } as const;
const ORIGIN: Record<string, string> = { INITIAL: "Ruta inicial", LIFE_STAGE: "Nueva etapa de vida", PROJECT: "Ruta por proyecto" };

function SeguimientoInner() {
  const search = useSearchParams();
  const initialTab = search.get("tab") === "evidencias" ? "evidencias" : "historial";
  const [tab, setTab] = useState<"historial" | "evidencias">(initialTab);
  const route = useResource<RouteOverview>("/luft/route");
  const evidence = useResource<EvidenceList>("/luft/evidence");

  const data = route.data;
  if (!data) return <PageState title="Seguimiento" back="/app/ruta" failure={route.failure} onRetry={route.reload} label="Cargando seguimiento…" />;

  return (
    <Screen className="d-wide">
      <Header back="/app/ruta" title="Seguimiento" subtitle="Lo que has hecho y lo que respalda tu perfil.">
        <div className="v2-pill-tabs" role="tablist" aria-label="Tipo de seguimiento">
          <button type="button" role="tab" aria-selected={tab === "historial"} onClick={() => setTab("historial")}>Historial</button>
          <button type="button" role="tab" aria-selected={tab === "evidencias"} onClick={() => setTab("evidencias")}>Evidencias</button>
        </div>
      </Header>

      <div className="l-body" style={{ gap: 16 }}>
        {tab === "historial" ? (
          <Card>
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 600 }}>{ORIGIN[data.route.origin] ?? "Ruta inicial"}</h2>
              <p className="l-small">Empezó el {fmtDate(data.route.startedAt)}</p>
            </div>
            {data.history.length === 0 ? (
              <p className="l-muted">Aún no hay cambios de etapa. Aparecerán aquí a medida que avances.</p>
            ) : (
              <ol className="v2-timeline">
                {[...data.history].reverse().map((step) => (
                  <li key={`${step.to}-${step.at}`}>
                    <strong>{step.toLabel}</strong>
                    {step.reason && STAGE_REASON[step.reason] && <small>{STAGE_REASON[step.reason]}</small>}
                    <small>{fmtDate(step.at)}</small>
                  </li>
                ))}
              </ol>
            )}
            <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "12px 14px", borderRadius: 14, background: "var(--l-n-100)", color: "var(--l-n-600)", fontSize: 13 }}>
              <Icon name="info" size={18} />
              <span>Podrás abrir una nueva ruta cuando esta llegue a tu perfil final.</span>
            </div>
          </Card>
        ) : (
          <Card>
            <div className="v2-card-head">
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 600 }}>Evidencias de tu perfil</h2>
                <p className="l-small">{data.evidence.verified} verificada{data.evidence.verified === 1 ? "" : "s"} de {plural(data.evidence.total, "registrada", "registradas")}</p>
              </div>
              <span className="l-icon-box green"><Icon name="verified_user" /></span>
            </div>
            {evidence.failure ? (
              <Alert>{evidence.failure}</Alert>
            ) : !evidence.data ? (
              <span className="l-small">Cargando evidencias…</span>
            ) : evidence.data.items.length === 0 ? (
              <Empty title="Todavía no hay evidencias" lufty={false}>Cada paso de tu ruta deja una evidencia con su fuente y su fecha.</Empty>
            ) : (
              <div className="l-list" style={{ margin: "0 -16px" }}>
                {evidence.data.items.map((item) => {
                  const [tone, label] = EVIDENCE_STATUS[item.status] ?? ["", item.status];
                  return (
                    <div key={item.id}>
                      <span className="l-grow">
                        <strong>{item.label}</strong>
                        <small>{item.sourceLabel} · {fmtDate(item.occurredAt)}{item.validUntil ? ` · vigente hasta el ${fmtDate(item.validUntil)}` : ""}</small>
                      </span>
                      <StatusChip tone={tone}>{label}</StatusChip>
                    </div>
                  );
                })}
              </div>
            )}
            <span className="v2-private">
              <Icon name="lock" size={16} />
              <span>Solo lo verificado por una fuente cuenta como verificado. <Link className="l-link" href="/app/perfil/privacidad">Tú controlas los permisos.</Link></span>
            </span>
          </Card>
        )}
      </div>
    </Screen>
  );
}

export default function RouteTrackingPage() {
  return (
    <Suspense fallback={<PageState title="Seguimiento" back="/app/ruta" failure="" onRetry={() => undefined} label="Cargando seguimiento…" />}>
      <SeguimientoInner />
    </Suspense>
  );
}
