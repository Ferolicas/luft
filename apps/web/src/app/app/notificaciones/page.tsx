"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useLuft } from "@/components/luft/shell";
import { Alert, Card, Header, Icon, Lufty, Screen, type IconName } from "@/components/luft/ui";
import { api, errorMessage } from "@/lib/api";
import { shortDate } from "@/lib/journey";
import { formatHourCO } from "@/lib/money";
import type { NotificationItem, NotificationsData } from "@/lib/types";

type Tab = "ALL" | "PAYMENTS" | "BADGES" | "LEARNING";

function matchesTab(item: NotificationItem, tab: Tab): boolean {
  if (tab === "ALL") return true;
  const hay = `${item.kind} ${item.title} ${item.body}`.toLowerCase();
  if (tab === "PAYMENTS") return hay.includes("pago") || hay.includes("cuota") || hay.includes("payment") || hay.includes("pse");
  if (tab === "BADGES") return hay.includes("logro") || hay.includes("insignia") || hay.includes("nivel") || hay.includes("xp") || hay.includes("racha");
  return hay.includes("curso") || hay.includes("lecci") || hay.includes("aprender") || hay.includes("tip") || hay.includes("módulo");
}

function visualFor(item: NotificationItem): { icon: IconName; bg: string; ink: string } {
  const hay = `${item.kind} ${item.title}`.toLowerCase();
  if (hay.includes("recibimos tu pago") || hay.includes("complet")) return { icon: "check_circle", bg: "#eafbf2", ink: "#087440" };
  if (hay.includes("vence") || hay.includes("cuota")) return { icon: "schedule", bg: "#fff8e7", ink: "#96630b" };
  if (hay.includes("insignia") || hay.includes("logro")) return { icon: "workspace_premium_fill", bg: "#fff8e7", ink: "#96630b" };
  if (hay.includes("curso") || hay.includes("lecci") || hay.includes("aprender")) return { icon: "school", bg: "#f1eeff", ink: "#7657f5" };
  if (hay.includes("nivel") || hay.includes("xp") || hay.includes("puntaje")) return { icon: "trending_up", bg: "#e9eeff", ink: "#1342d3" };
  return { icon: "info", bg: "#e9eeff", ink: "#1342d3" };
}

function bucketLabel(iso: string): "HOY" | "ESTA SEMANA" | "ANTERIORES" {
  const ageDays = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (ageDays <= 0) return "HOY";
  if (ageDays <= 7) return "ESTA SEMANA";
  return "ANTERIORES";
}

function formatStamp(iso: string): string {
  const ageDays = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (ageDays <= 0) return formatHourCO(iso);
  if (ageDays <= 7) return new Date(iso).toLocaleDateString("es-CO", { weekday: "short", timeZone: "America/Bogota" }).replace(".", "");
  return shortDate(iso);
}

export default function NotificationsPage() {
  const { reload } = useLuft();
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [unread, setUnread] = useState(0);
  const [tab, setTab] = useState<Tab>("ALL");
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setFailure("");
    try {
      const result = await api<NotificationsData>("/luft/notifications");
      setItems(result.items);
      setUnread(result.unread);
    } catch (cause) { setFailure(errorMessage(cause)); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function markRead() {
    setBusy(true);
    try {
      await api("/luft/notifications/read", { method: "POST", body: JSON.stringify({}) });
      await Promise.all([load(), reload()]);
    } catch (cause) { setFailure(errorMessage(cause)); } finally { setBusy(false); }
  }

  const filtered = (items ?? []).filter((item) => matchesTab(item, tab));
  const grouped = new Map<string, NotificationItem[]>();
  for (const item of filtered) {
    const label = bucketLabel(item.createdAt);
    grouped.set(label, [...(grouped.get(label) ?? []), item]);
  }
  const groupEntries = [...grouped.entries()];

  return (
    <Screen>
      <Header
        back="/app"
        title="Notificaciones"
        subtitle={unread > 0 ? `Tienes ${unread} notificación${unread === 1 ? "" : "es"} sin leer` : "Estás al día con tus avisos"}
      />
      <div className="l-body">
        <div className="l-pills" role="group" aria-label="Filtrar notificaciones">
          {([["ALL", "Todas"], ["PAYMENTS", "Pagos"], ["BADGES", "Logros"], ["LEARNING", "Aprender"]] as const).map(([key, label]) => (
            <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>
          ))}
        </div>

        {failure && <Alert>{failure}</Alert>}
        {items === null && !failure && <p className="l-muted">Cargando notificaciones…</p>}
        {items && filtered.length === 0 && (
          <div className="l-empty">
            <Lufty mood="neutral" width={72} />
            <strong style={{ color: "var(--l-n-900)" }}>No hay notificaciones aquí</strong>
            <span>Las novedades de tus cuotas, tus cursos y tus logros aparecerán en este buzón.</span>
          </div>
        )}

        {groupEntries.map(([label, group], idx) => (
          <section key={label} className="l-stack" style={{ gap: 10 }}>
            <div className="l-row between">
              <span className="l-overline" style={{ color: "var(--l-n-600)" }}>{label}</span>
              {idx === 0 && unread > 0 && (
                <button type="button" className="l-link-button" style={{ fontSize: 12 }} onClick={markRead} disabled={busy}>
                  {busy ? "Marcando…" : "Marcar como leídas"}
                </button>
              )}
            </div>
            <Card className="flush">
              <div className="l-list">
                {group.map((item) => {
                  const vis = visualFor(item);
                  const row = (
                    <>
                      <span className="l-cat-badge round" style={{ background: vis.bg, color: vis.ink }}><Icon name={vis.icon} size={20} /></span>
                      <span className="l-grow">
                        <span className="l-row between" style={{ gap: 8 }}>
                          <strong style={{ fontWeight: item.readAt ? 400 : 500 }}>{item.title}</strong>
                          <span className="l-small">{formatStamp(item.createdAt)}</span>
                        </span>
                        <small>{item.body}</small>
                      </span>
                    </>
                  );
                  return item.href && item.href.startsWith("/") ? <Link key={item.id} href={item.href}>{row}</Link> : <div key={item.id}>{row}</div>;
                })}
              </div>
            </Card>
          </section>
        ))}
      </div>
    </Screen>
  );
}
