"use client";

import "@/app/luft-v2.css";
import Link from "next/link";
import { useEffect, useState } from "react";
import { pendingInvitation } from "@/lib/v2/api";
import type { DashboardRoute, StageKey } from "@/lib/v2/types";
import { Button, Card, Icon, Tip, type IconName } from "../ui";

/**
 * Accesos a las secciones V2. Sirven para el hub de Perfil, la barra lateral de
 * escritorio y cualquier menú: `href`, etiqueta, descripción corta e ícono del set existente.
 */
export const V2_LINKS: Array<{ href: string; label: string; text: string; icon: IconName }> = [
  { href: "/app/ruta", label: "Mi ruta", text: "Categoría, arquetipo y etapas", icon: "flag" },
  { href: "/app/formalizacion", label: "Formalización", text: "Diagnóstico y declaración asistida", icon: "calculate" },
  { href: "/app/finanzas", label: "Mis finanzas", text: "Tarjetas, créditos y conexiones", icon: "credit_card" },
  { href: "/app/familia", label: "LUFT Familia", text: "Hogar, metas y aportes", icon: "group" },
  { href: "/app/proyectos", label: "Mis proyectos", text: "Planes para tus metas de vida", icon: "bookmark" },
  { href: "/app/oportunidades", label: "Oportunidades", text: "Productos que encajan con tu perfil", icon: "account_balance" },
  { href: "/app/perfil/privacidad", label: "Privacidad", text: "Autorizaciones y habeas data", icon: "verified_user" },
];

export const STAGE_ORDER: Array<{ key: StageKey; label: string }> = [
  { key: "CONOCETE", label: "Conócete" },
  { key: "FORMALIZATE", label: "Formalízate" },
  { key: "PREPARATE", label: "Prepárate" },
  { key: "DEMUESTRA", label: "Demuestra" },
  { key: "AVANZA", label: "Avanza" },
];

/**
 * Resumen de la ruta para el inicio (Home · Mi ruta · Variante B): etapa actual N de 5,
 * barra segmentada de 5 etapas, siguiente etapa y siguiente paso accionable.
 */
export function RouteSummaryCard({ route }: { route: DashboardRoute | null | undefined }) {
  if (!route) return null;
  const pos = Math.max(0, STAGE_ORDER.findIndex((stage) => stage.key === route.visibleStage.key));
  const nextStage = STAGE_ORDER[pos + 1];
  const next = route.nextStep;
  return (
    <Card className="v2-route-card">
      <div className="l-row between">
        <span className="l-row" style={{ gap: 8, fontSize: 14, fontWeight: 500, color: "var(--l-n-600)" }}><span className="l-icon-box sm"><Icon name="flag" size={16} /></span>Mi ruta</span>
        <Link href="/app/ruta" className="l-link" style={{ fontSize: 14 }}>Ver toda mi ruta</Link>
      </div>
      <div className="stage-head">
        <div>
          <span className="l-small">Etapa {pos + 1} de {STAGE_ORDER.length}</span>
          <strong>{route.visibleStage.title}</strong>
        </div>
        <span className="pct">{route.progressPercent}%</span>
      </div>
      <div className="v2-route-segs" role="progressbar" aria-label={`Etapa ${pos + 1} de ${STAGE_ORDER.length}: ${route.visibleStage.title}`} aria-valuenow={route.progressPercent} aria-valuemin={0} aria-valuemax={100}>
        {STAGE_ORDER.map((stage, index) => {
          const fill = index < pos ? 100 : index === pos ? Math.max(8, Math.min(100, route.progressPercent)) : 0;
          return <span key={stage.key} className={index <= pos ? "seg active" : "seg"}><i style={{ width: `${fill}%` }} /></span>;
        })}
      </div>
      <span className="l-small">
        {nextStage ? `Siguiente etapa: ${nextStage.label}` : "Última etapa de tu ruta"}
        {route.categoryBrand ? ` · ${route.categoryBrand}` : ""}
        {route.archetype?.name ? ` · ${route.archetype.name}` : ""}
      </span>
      {next && (
        <div className="next-box">
          <div className="l-row" style={{ gap: 10 }}>
            <span className="l-icon-box sm"><Icon name="flag" size={16} /></span>
            <span className="l-grow"><small>Tu siguiente paso</small><strong>{next.title}</strong></span>
          </div>
          <Button href={next.href} arrow>Continuar</Button>
        </div>
      )}
    </Card>
  );
}

/**
 * Aviso para retomar una invitación a un hogar que quedó pendiente antes de registrarse o entrar.
 * No muestra nada si no hay invitación guardada en este dispositivo.
 */
export function PendingInvitation() {
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => { const stored = pendingInvitation(); if (stored) setToken(stored); }, []);
  if (!token) return null;
  return (
    <Tip icon="group" title="Tienes una invitación a un hogar LUFT">
      Quedó pendiente antes de entrar a tu cuenta. <Link className="l-link" href={`/invitacion/${encodeURIComponent(token)}`}>Revisarla ahora</Link>
    </Tip>
  );
}
