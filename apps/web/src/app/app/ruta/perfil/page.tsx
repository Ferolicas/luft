"use client";

import Link from "next/link";
import { useState } from "react";
import { useLuft } from "@/components/luft/shell";
import { Alert, Button, Card, Header, Icon, OptionCard, Screen, Sheet } from "@/components/luft/ui";
import { PageState, SectionTitle, SheetHead } from "@/components/luft/v2/kit";
import { fmtDate, send, useAction, useResource } from "@/lib/v2/api";
import type { ArchetypeBasis, Category, RouteOverview } from "@/lib/v2/types";

const BASIS: Record<ArchetypeBasis, string> = {
  RULES: "Lo asignan reglas que leen tus respuestas y tus evidencias.",
  LEGACY_EQUIVALENCE: "Viene de la equivalencia con tu perfil anterior, mientras reunimos más información.",
  DEFAULT: "Es el arquetipo inicial de tu categoría, mientras reunimos más información.",
};

export default function RouteProfilePage() {
  const { reload: reloadDashboard, notify } = useLuft();
  const route = useResource<RouteOverview>("/luft/route");
  const [changeCategory, setChangeCategory] = useState(false);

  const data = route.data;
  if (!data) return <PageState title="Tu perfil en la ruta" back="/app/ruta" failure={route.failure} onRetry={route.reload} label="Cargando tu perfil en la ruta…" />;

  const { category, archetype } = data;
  const applied = (next: RouteOverview) => {
    route.setData(next);
    setChangeCategory(false);
    notify("Categoría actualizada.");
    void reloadDashboard();
  };

  return (
    <Screen>
      <Header back="/app/ruta" title="Tu perfil en la ruta" subtitle="Quién eres hoy y qué lo puede cambiar." />
      <div className="l-body" style={{ gap: 18 }}>
        <Card>
          <div className="l-row" style={{ gap: 12 }}>
            <span className="l-icon-box" style={{ width: 42, height: 42, borderRadius: 14 }}><Icon name="person" size={20} /></span>
            <div className="l-grow">
              <span className="l-small">Tu arquetipo</span>
              <strong style={{ display: "block", fontSize: 18, fontWeight: 700 }}>{archetype?.name ?? "Por definir"}</strong>
            </div>
          </div>
          {archetype?.assignedAt && <span className="l-small">Desde el {fmtDate(archetype.assignedAt)}</span>}
          <p className="l-muted" style={{ lineHeight: "20px" }}>
            {archetype?.description || "Tu arquetipo evoluciona conforme sumas información verificada a tu perfil financiero."}
          </p>
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", borderRadius: 12, background: "var(--l-blue-50)", color: "var(--l-blue-500)", fontSize: 13, fontWeight: 500 }}>
            <Icon name="sync" size={16} />
            <span>Cambia conforme conozcamos más de ti</span>
          </div>
        </Card>

        <Card>
          <div className="l-row between">
            <div className="l-row" style={{ gap: 12 }}>
              <span className="l-icon-box" style={{ width: 42, height: 42, borderRadius: 14 }}><Icon name="workspace_premium" size={20} /></span>
              <div>
                <span className="l-small">Tu categoría</span>
                <strong style={{ display: "block", fontSize: 18, fontWeight: 700 }}>{category.brand}</strong>
              </div>
            </div>
            {!data.route.categoryLocked && (
              <button type="button" className="l-link-button" onClick={() => setChangeCategory(true)}>Cambiar</button>
            )}
          </div>
          <p className="l-muted" style={{ lineHeight: "20px" }}>
            Define el servicio que recibes. Te la sugerimos según tus respuestas: {category.description || category.label}.
          </p>
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", borderRadius: 12, background: "var(--l-n-100)", color: "var(--l-n-600)", fontSize: 13, fontWeight: 500 }}>
            <Icon name="lock" size={16} />
            <span>{data.route.categoryLocked ? "Quedó fija al iniciar tu primer crédito" : "Puedes cambiarla antes de iniciar tu primer crédito"}</span>
          </div>
        </Card>

        <SectionTitle>Preguntas frecuentes</SectionTitle>
        <Card className="flush v2-faq">
          <details open>
            <summary>¿En qué se diferencian categoría y arquetipo?<Icon name="keyboard_arrow_down" size={20} /></summary>
            <p>La categoría es tu plan y no cambia en esta ruta. El arquetipo es cómo lo recorres y evoluciona con tus evidencias.</p>
          </details>
          <details>
            <summary>¿Por qué tengo este arquetipo?<Icon name="keyboard_arrow_down" size={20} /></summary>
            <p>{archetype ? `${archetype.summary} ${BASIS[archetype.basis]}` : "Se asigna automáticamente al completar tus dos preguntas de clasificación y se ajusta con nuevas evidencias."}</p>
          </details>
          <details>
            <summary>¿Quién puede ver mis evidencias?<Icon name="keyboard_arrow_down" size={20} /></summary>
            <p>Solo tú decides qué compartes y con qué entidad financiera en <Link className="l-link" href="/app/perfil/privacidad">Privacidad</Link>. LUFT no entrega tus soportes sin autorización explícita.</p>
          </details>
        </Card>

        <div style={{ marginTop: 8 }}>
          <Button href="/app/perfil/financiero" arrow>Sumar evidencias a mi perfil</Button>
        </div>
      </div>

      {changeCategory && <CategoryPickerSheet current={category.code} onClose={() => setChangeCategory(false)} onSaved={applied} />}
    </Screen>
  );
}

function CategoryPickerSheet({ current, onClose, onSaved }: { current: string; onClose: () => void; onSaved: (next: RouteOverview) => void }) {
  const categories = useResource<{ items: Category[] }>("/luft/categories");
  const [selected, setSelected] = useState(current);
  const save = useAction();

  async function submit() {
    const result = await save.run(() => send<RouteOverview>("PUT", "/luft/route/category", { categoryCode: selected }));
    if (result) onSaved(result);
  }

  return (
    <Sheet onClose={onClose} title="Cambiar categoría">
      <SheetHead title="Tu categoría en LUFT" />
      <p className="l-muted">Define el tipo de acompañamiento de tu ruta. Cuando inicies tu crédito constructor quedará fija.</p>
      {categories.failure && <Alert>{categories.failure}</Alert>}
      <div className="l-stack">
        {(categories.data?.items ?? []).map((item) => (
          <OptionCard key={item.code} selected={selected === item.code} onSelect={() => setSelected(item.code)} title={item.brand} description={item.description} />
        ))}
      </div>
      {save.failure && <Alert>{save.failure}</Alert>}
      <Button onClick={submit} disabled={save.busy || selected === current}>{save.busy ? "Guardando…" : "Guardar categoría"}</Button>
    </Sheet>
  );
}
