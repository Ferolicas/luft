"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, money } from "@/lib/api";
import { isSettled, nextInstallment, planSteps } from "@/lib/credit";
import { daysUntil, shortDate } from "@/lib/journey";
import { leftAfter, todayISO, type MoneyView } from "@/lib/money";
import type { DashboardData } from "@/lib/types";
import type { SessionUser } from "../app-shell";
import { NotificationBell } from "./notifications";
import { firstName, initials } from "./shell";
import { Bar, Button, Card, Carousel, Chip, Header, Icon, Lufty, Screen, Spark, Staircase } from "./ui";

const TIPS = [
  { title: "Paga antes de la fecha límite", text: "Programa un recordatorio 3 días antes. Pagar a tiempo es lo que más pesa en tu historial.", color: "var(--l-blue-500)", ink: "var(--l-blue-500)" },
  { title: "Usa menos del 30% de tu cupo", text: "Si tienes tarjeta, mantener su uso bajo muestra que manejas bien tu crédito.", color: "var(--l-violet-400)", ink: "var(--l-violet-600)" },
  { title: "Evita pedir varios créditos a la vez", text: "Muchas solicitudes seguidas pueden verse como riesgo para las entidades.", color: "var(--l-green-300)", ink: "var(--l-green-500)" },
];

function greeting() { const hour = new Date().getHours(); return hour < 12 ? "Buenos días," : hour < 19 ? "Buenas tardes," : "Buenas noches,"; }

/** Inicio de LUFT Jóvenes: plata del día, progreso y crédito real. */
export function YouthHome({ user, data }: { user: SessionUser; data: DashboardData }) {
  const { credit, progress } = data;
  const next = nextInstallment(credit);
  const installments = credit?.loan?.installments ?? [];
  const paid = installments.filter(isSettled).length;
  const settled = Boolean(credit?.loan) && !next;
  const [ledger, setLedger] = useState<MoneyView | null>(null);
  useEffect(() => { api<MoneyView>("/luft/money").then(setLedger).catch(() => setLedger(null)); }, []);
  const summary = ledger?.summary;
  const today = (ledger?.entries ?? []).filter((entry) => entry.direction === "EXPENSE" && entry.occurredOn === todayISO()).slice(0, 3);
  const levelSpan = progress.nextLevelXp - progress.floorXp;
  const left = summary ? leftAfter(summary, next ? Number(next.amountCOP) : 0) : null;

  return (
    <Screen className="d-home">
      <Header>
        <div className="l-greeting">
          <span className="l-avatar">{initials(user.fullName)}</span>
          <span className="l-grow"><small>{greeting()}</small><strong>{firstName(user.fullName)}</strong></span>
          <NotificationBell />
        </div>
      </Header>
      <div className="l-body tabbed" style={{ gap: 28 }}>
        <nav className="l-shortcuts" aria-label="Accesos rápidos">
          <Link href="/app/ingresos"><span><Icon name="payments" size={24} /></span>Ingresos</Link>
          <Link href="/app/gastos"><span><Icon name="receipt_long" size={24} /></span>Gastos</Link>
          <Link href="/app/aprender"><span><Icon name="school" size={24} /></span>Aprender</Link>
          <Link href="/app/progreso"><span><Icon name="speed" size={24} /></span>Progreso</Link>
        </nav>

        {!ledger?.plan ? (
          <Card>
            <span className="l-overline">Tu plata en {new Date().toLocaleDateString("es-CO", { month: "long" })}</span>
            <div className="l-big-number text">Iniciemos tu primer resumen</div>
            <p className="l-muted">Cuéntanos con cuánta plata cuentas este mes y registra 3 gastos. Con eso calculamos cuánto te queda.</p>
            <Button href="/app/plata" arrow>Armar mi resumen</Button>
          </Card>
        ) : (
          <Card>
            <div className="l-section-title"><h2>Tus gastos de hoy</h2><Link href="/app/gastos">Ver todos</Link></div>
            <span className="l-small">Hoy llevas</span>
            <div className="l-big-number">{money(summary?.todayExpenseCOP ?? 0)}</div>
            <span className="l-small">{summary?.todayCount ?? 0} gastos</span>
            {today.length > 0 && <div className="l-list">{today.map((entry) => <div key={entry.id}><span className="l-grow"><strong>{entry.label}</strong><small>{entry.category}</small></span><strong>−{money(entry.amountCOP)}</strong></div>)}</div>}
            <Button href="/app/gastos/nuevo" icon="add">Registrar un gasto</Button>
          </Card>
        )}

        <section className="l-stack">
          <div className="l-section-title"><h2>Tu progreso</h2><Link href="/app/progreso">Ver todo</Link></div>
          <Link href="/app/progreso" className="l-card tight">
            <div className="l-row between"><Chip tone="blue" large icon="verified_user_fill">Nivel {progress.level}</Chip><Chip tone="amber" large icon="local_fire_department_fill">{progress.streakDays}</Chip></div>
            <Bar value={levelSpan > 0 ? ((progress.xp - progress.floorXp) / levelSpan) * 100 : 0} tone="violet" label="Experiencia del nivel" />
            <span className="l-small">{progress.toNext} XP para el Nivel {progress.level + 1}</span>
            {installments.length > 0 && <Staircase steps={planSteps(installments.length, paid, next?.sequence ?? null)} label={`${paid} de ${installments.length} cuotas pagadas`} />}
          </Link>
        </section>

        {summary && ledger?.plan && (
          <Card>
            <div className="l-section-title"><h2>Tu plata este mes</h2><Link href="/app/ingresos">Ver todo</Link></div>
            <div className="l-row between"><span>Te entra</span><strong>{money(summary.incomeCOP)}</strong></div>
            <div className="l-row between"><span>Gastaste</span><strong>{money(summary.expenseCOP)}</strong></div>
            {next && <div className="l-row between"><span>Cuota</span><strong>{money(next.amountCOP)}</strong></div>}
            {left != null && <div className="l-row between"><span>Te queda</span><strong>{money(Math.max(0, left))}</strong></div>}
            {summary.byCategory.length > 0 && <div className="l-stack">{summary.byCategory.slice(0, 4).map((item) => <div key={item.category} className="l-row between"><span>{item.category}</span><span>{money(item.amountCOP)}</span></div>)}</div>}
          </Card>
        )}

        <Card>
          <div className="l-credit-head">
            <span className="title"><Icon name="account_balance_wallet" />Tu crédito LUFT</span>
            {credit?.loan && <Chip tone={installments.some((row) => row.status === "OVERDUE") ? "red" : "green"} dot>{installments.some((row) => row.status === "OVERDUE") ? "En mora" : settled ? "Pagado" : "Al día"}</Chip>}
          </div>
          {settled ? <>
            <div className="l-big-number text">¡Pagaste todo tu crédito!</div>
            <p className="l-muted">Tus cuotas quedaron registradas. Mira lo que lograste.</p>
            <Button href="/app/recorrido">Ver tu recorrido</Button>
          </> : next ? <>
            <span className="l-small">Próxima cuota · {next.sequence} de {installments.length}</span>
            <div className="l-big-number">{money(next.amountCOP)}</div>
            <span className="l-small">Vence {shortDate(next.dueDate)}{daysUntil(next.dueDate) >= 0 ? ` · en ${daysUntil(next.dueDate)} días` : ""}</span>
            <Button href="/app/pagar">Pagar cuota</Button>
          </> : <>
            <div className="l-big-number text">Tu crédito y tu programa</div>
            <p className="l-muted">Un crédito para empezar tu historial{(data.learning?.length ?? 0) > 0 ? ` y ${data.learning.length} módulos para manejar tu plata` : ""}. El monto y las cuotas salen del producto vigente.</p>
            <Button href="/app/credito" arrow>Ver mi oferta</Button>
          </>}
        </Card>

        <section className="l-stack">
          <div className="l-section-title"><div><h2>Tips de Lufty</h2><span className="l-small">Uno nuevo cada día · desliza para ver más</span></div><Link href="/app/aprender">Ver todos</Link></div>
          <Carousel label="Tips de Lufty">
            {TIPS.map((tip) => (
              <article className="l-tipcard" key={tip.title}>
                <div className="art" style={{ background: tip.color }}><Lufty mood="wink" tone="white" width={132} /><Spark className="spark" size={14} style={{ left: "58%", top: 24 }} /></div>
                <div className="copy"><h3>{tip.title}</h3><p className="l-muted">{tip.text}</p></div>
              </article>
            ))}
          </Carousel>
        </section>
      </div>
    </Screen>
  );
}
