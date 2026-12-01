"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useLuft } from "@/components/luft/shell";
import { Alert, Button, Card, Header, Icon, Screen, Segmented } from "@/components/luft/ui";
import { api, errorMessage } from "@/lib/api";
import { relativeTime } from "@/lib/journey";
import type { NotificationItem, NotificationsData } from "@/lib/types";

type Filter = "ALL" | "PAY" | "WIN" | "LEARN";

const bucket = (kind: string): Filter => {
  if (kind.startsWith("payment")) return "PAY";
  if (kind.includes("formal") || kind.includes("lesson") || kind.includes("learning")) return "LEARN";
  if (kind.startsWith("score") || kind.startsWith("credit") || kind.startsWith("kyc") || kind.startsWith("matching") || kind.startsWith("cards")) return "WIN";
  return "ALL";
};

function groupLabel(createdAt: string) {
  const ageMs = Date.now() - new Date(createdAt).getTime();
  if (ageMs < 86_400_000) return "HOY";
  if (ageMs < 7 * 86_400_000) return "ESTA SEMANA";
  return "ANTERIORES";
}

export default function NotificationsPage() {
  const { reload, notificationTick } = useLuft();
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [failure, setFailure] = useState("");
  const [filter, setFilter] = useState<Filter>("ALL");
  const load = useCallback(async () => {
    try {
      const result = await api<NotificationsData>("/luft/notifications");
      setItems(result.items);
      setFailure("");
    } catch (cause) { setFailure(errorMessage(cause)); }
  }, []);
  useEffect(() => { void load(); }, [load, notificationTick]);
  const visible = (items ?? []).filter((item) => filter === "ALL" || bucket(item.kind) === filter);
  const unread = (items ?? []).filter((item) => !item.readAt).length;
  const groups = (["HOY", "ESTA SEMANA", "ANTERIORES"] as const)
    .map((label) => ({ label, rows: visible.filter((item) => groupLabel(item.createdAt) === label) }))
    .filter((group) => group.rows.length > 0);

  async function markAll() {
    await api("/luft/notifications/read", { method: "POST", body: JSON.stringify({}) });
    await load();
    await reload();
  }

  return (
    <Screen>
      <Header back="/app" title="Notificaciones" subtitle={unread > 0 ? `Tienes ${unread} sin leer` : "Estás al día"} />
      <div className="l-body">
        <Segmented<Filter> label="Filtrar notificaciones" value={filter} onChange={setFilter} options={[{ value: "ALL", label: "Todas" }, { value: "PAY", label: "Pagos" }, { value: "WIN", label: "Logros" }, { value: "LEARN", label: "Aprender" }]} />
        {unread > 0 && <Button variant="secondary" small onClick={markAll}>Marcar como leídas</Button>}
        {failure && <Alert>{failure}</Alert>}
        {items && visible.length === 0 && <Card><p className="l-muted">No hay notificaciones en este filtro.</p></Card>}
        {groups.map((group) => (
          <section className="l-stack" key={group.label} style={{ gap: 8 }}>
            <span className="l-overline">{group.label}</span>
            <Card className="tight">
              <ul className="l-notifs">{group.rows.map((item) => {
                const inner = <><span className="dot" aria-hidden="true" /><span className="l-grow"><strong>{item.title}</strong><p>{item.body}</p><time dateTime={item.createdAt}>{relativeTime(item.createdAt)}</time></span></>;
                return <li key={item.id} className={item.readAt ? "read" : ""}>{item.href?.startsWith("/") ? <Link href={item.href}>{inner}<Icon name="chevron_right" /></Link> : <div>{inner}</div>}</li>;
              })}</ul>
            </Card>
          </section>
        ))}
      </div>
    </Screen>
  );
}
