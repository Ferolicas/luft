"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Button, Card, Header, Icon, Screen } from "@/components/luft/ui";
import { PageState, StatusChip } from "@/components/luft/v2/kit";
import { useResource } from "@/lib/v2/api";
import type { RouteOverview } from "@/lib/v2/types";

const STAGE_STATUS = { DONE: ["green", "Completada"], CURRENT: ["blue", "En progreso"], PENDING: ["", "Pendiente"] } as const;

export default function RouteStageDetailPage() {
  const params = useParams<{ stage: string }>();
  const stageKey = (params.stage ?? "").toUpperCase();
  const route = useResource<RouteOverview>("/luft/route");
  const data = route.data;
  if (!data) return <PageState title="Etapa de tu ruta" back="/app/ruta" failure={route.failure} onRetry={route.reload} label="Cargando etapa…" />;

  const idx = data.stages.findIndex((s) => s.key === stageKey);
  const stage = idx >= 0 ? data.stages[idx] : data.stages[0];
  const [tone, label] = STAGE_STATUS[stage.status];
  const doneCount = stage.items.filter((i) => i.done).length;

  return (
    <Screen className="d-wide">
      <Header back="/app/ruta" title={`${idx >= 0 ? idx + 1 : 1}. ${stage.title}`} subtitle={stage.description} />
      <div className="l-body" style={{ gap: 16 }}>
        <Card>
          <div className="l-row between">
            <div>
              <span className="l-small">Avance de la etapa</span>
              <strong style={{ display: "block", fontSize: 20, fontWeight: 700 }}>{doneCount} de {stage.items.length} tareas</strong>
            </div>
            <StatusChip tone={tone}>{label}</StatusChip>
          </div>
          <div className="l-list" style={{ margin: "0 -20px" }}>
            {stage.items.map((item) => {
              const inner = (
                <>
                  <span className={`l-icon-box sm ${item.done ? "green" : item.waiting ? "amber" : ""}`}>
                    <Icon name={item.done ? "check_circle" : item.waiting ? "schedule" : "chevron_right"} size={16} />
                  </span>
                  <span className="l-grow">
                    <strong>{item.label}</strong>
                    {item.detail && <small>{item.detail}</small>}
                  </span>
                  {item.href && !item.done && <Icon name="chevron_right" size={18} />}
                </>
              );
              return item.href && !item.done ? <Link key={item.key} href={item.href}>{inner}</Link> : <div key={item.key}>{inner}</div>;
            })}
          </div>
        </Card>
        <Button variant="secondary" href="/app/ruta">Volver a Mi ruta</Button>
      </div>
    </Screen>
  );
}
