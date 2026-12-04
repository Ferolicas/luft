"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { SessionUser } from "@/components/app-shell";
import { firstName, initials, useLuft } from "@/components/luft/shell";
import { NotificationBell } from "@/components/luft/notifications";
import { Bar, Button, Carousel, Chip, Header, Icon, Lufty, Screen, Segments, Spark, Staircase, type IconName } from "@/components/luft/ui";
import { api, money } from "@/lib/api";
import { installmentsLabel, isSettled, nextInstallment, planSteps } from "@/lib/credit";
import { shortDate } from "@/lib/journey";
import { expenseMeta, formatHourCO, monthLabelEs, todayISO, type MoneyView } from "@/lib/money";
import type { DashboardData } from "@/lib/types";

const YOUTH_TIPS: Array<{ color: string; tint: string; mood: "wink" | "happy"; icon: IconName; label: string; title: string; body: string }> = [
  { color: "#1342d3", tint: "#1342d3", mood: "happy", icon: "schedule", label: "TIP 1 DE 3 · HOY", title: "Paga antes de la fecha límite", body: "Programa un recordatorio 3 días antes. Pagar a tiempo es lo que más pesa en tu historial." },
  { color: "#7657f5", tint: "#492fb1", mood: "wink", icon: "percent", label: "TIP 2 DE 3", title: "Cuida tus gastos hormiga", body: "Anotar cafés, snacks y domicilios te deja ver dónde se escapa la plata del mes." },
  { color: "#35c77a", tint: "#087440", mood: "happy", icon: "verified_user", label: "TIP 3 DE 3", title: "Evita pedir varios créditos a la vez", body: "Muchas solicitudes seguidas pueden verse como riesgo para las entidades." },
];

export function YouthHome({ user: propUser, data: propData }: { user?: SessionUser; data?: DashboardData } = {}) {
  const ctx = useLuft();
  const user = propUser ?? ctx.user;
  const data = propData ?? ctx.data;
  const [ledger, setLedger] = useState<MoneyView | null>(null);
  useEffect(() => {
    api<MoneyView>("/luft/money").then(setLedger).catch(() => undefined);
  }, []);

  const { progress, credit, streak } = data;
  const loan = credit?.loan;
  const rows = loan?.installments ?? [];
  const next = nextInstallment(credit);
  const completedCredit = Boolean(loan && !next);
  const installmentReserve = next ? Number(next.amountCOP) - Number(next.paidCOP) : 0;
  const paidCount = rows.filter(isSettled).length;
  const percent = ((progress.xp - progress.floorXp) / Math.max(1, progress.nextLevelXp - progress.floorXp)) * 100;
  const greeting = new Date().getHours() < 12 ? "Buenos días," : new Date().getHours() < 19 ? "Buenas tardes," : "Buenas noches,";
  const currentMonth = monthLabelEs(ledger?.summary.month);

  const today = todayISO();
  const todayExpenses = (ledger?.entries ?? []).filter((e) => e.direction === "EXPENSE" && e.occurredOn === today);
  const todayTotal = ledger?.summary.todayExpenseCOP ?? todayExpenses.reduce((s, e) => s + e.amountCOP, 0);
  const todayByCategory = new Map<string, number>();
  for (const item of todayExpenses) {
    todayByCategory.set(item.category, (todayByCategory.get(item.category) ?? 0) + item.amountCOP);
  }
  const monthTotalSpent = Math.max(1, (ledger?.summary.expenseCOP ?? 0) + installmentReserve);

  return (
    <Screen className="d-home">
      <Header>
        <div className="l-greeting">
          <span className="l-avatar">{initials(user.fullName)}</span>
          <span className="l-grow"><small>{greeting}</small><strong>{firstName(user.fullName)}</strong></span>
          <NotificationBell />
        </div>
      </Header>

      <div className="l-body tabbed">
        <div className="l-home-cards">
          <Carousel label="Tu plata y tu crédito">
            <article className="l-home-slide">
              {!ledger?.plan ? (
                <>
                  <div className="l-row between">
                    <span className="l-row" style={{ gap: 8, fontSize: 14, fontWeight: 500, color: "var(--l-n-600)" }}>
                      <Icon name="account_balance_wallet" size={18} />Tu plata en {currentMonth}
                    </span>
                    <Chip tone="blue">Iniciemos</Chip>
                  </div>
                  <div className="l-stack" style={{ gap: 4 }}>
                    <span className="l-small">Iniciemos tu primer resumen</span>
                    <strong style={{ fontSize: 22, lineHeight: "28px", fontWeight: 700, color: "var(--l-n-900)" }}>¿Cómo se mueve tu plata?</strong>
                    <p className="l-muted">Cuéntanos cuánto te entra y tus últimos gastos. En menos de 1 minuto ves cuánto te queda cada mes.</p>
                  </div>
                  <Segments total={3} done={0} />
                  <Button href="/app/plata" arrow>Agregar mi plata del mes</Button>
                </>
              ) : (
                <>
                  <div className="l-row between">
                    <span className="l-row" style={{ gap: 8, fontSize: 15, fontWeight: 500, color: "var(--l-n-700)", whiteSpace: "nowrap" }}>
                      <Icon name="account_balance_wallet" size={20} />Tu plata en {currentMonth}
                    </span>
                  </div>
                  <div className="l-stack" style={{ gap: 2 }}>
                    <span className="l-small">Gastaste</span>
                    <div className="l-big-number">{money(ledger.summary.expenseCOP)}</div>
                  </div>
                  <div className="l-stacked-bar" aria-label="Distribución de gastos del mes">
                    {installmentReserve > 0 && <i style={{ width: `${(installmentReserve / monthTotalSpent) * 100}%`, background: "#041b62" }} />}
                    {ledger.summary.byCategory.slice(0, 5).map((cat) => (
                      <i key={cat.category} style={{ width: `${(cat.amountCOP / monthTotalSpent) * 100}%`, background: expenseMeta(cat.category).bar }} />
                    ))}
                    {ledger.summary.expenseCOP === 0 && installmentReserve === 0 && <i style={{ width: "100%", background: "var(--l-n-200)" }} />}
                  </div>
                  <hr className="l-divider" />
                  <div className="l-row between">
                    <strong style={{ fontSize: 14, fontWeight: 500 }}>En qué se fue tu plata</strong>
                    <Link href="/app/gastos" className="l-link" style={{ fontSize: 13 }}>Ver todo</Link>
                  </div>
                  <div className="l-legend-grid">
                    {installmentReserve > 0 && <span className="l-legend-item"><i style={{ background: "#041b62" }} /><span>Cuota LUFT</span></span>}
                    {ledger.summary.byCategory.slice(0, installmentReserve > 0 ? 5 : 6).map((cat) => (
                      <span key={cat.category} className="l-legend-item">
                        <i style={{ background: expenseMeta(cat.category).bar }} />
                        <span>{cat.category}</span>
                      </span>
                    ))}
                  </div>
                  <Button href="/app/gastos/nuevo">Registrar gasto</Button>
                </>
              )}
            </article>

            <article className="l-home-slide">
              {completedCredit ? (
                <>
                  <div className="l-row between">
                    <span className="l-row" style={{ gap: 8, fontSize: 14, fontWeight: 500, color: "var(--l-n-600)" }}>
                      <Icon name="credit_card" size={18} />Tu crédito LUFT
                    </span>
                    <Chip tone="green">Pagado</Chip>
                  </div>
                  <div style={{ position: "relative", height: 96, display: "grid", placeItems: "center" }}>
                    <Lufty mood="happy" tone="blue" width={92} motion="hop soft" />
                    <Spark size={14} style={{ position: "absolute", left: "26%", top: 14, color: "var(--l-amber-300)" }} />
                    <Spark size={12} style={{ position: "absolute", right: "24%", top: 20, color: "var(--l-amber-300)" }} />
                  </div>
                  <div className="l-center l-stack" style={{ gap: 4 }}>
                    <strong style={{ fontSize: 20, fontWeight: 700 }}>¡Pagaste todo tu crédito!</strong>
                    <span className="l-muted">Tus {installmentsLabel(rows.length)}, todas a tiempo.</span>
                  </div>
                  <Button href="/app/recorrido" arrow>Ver tu recorrido</Button>
                </>
              ) : loan && next ? (
                <>
                  <div className="l-row between">
                    <span className="l-row" style={{ gap: 8, fontSize: 14, fontWeight: 500, color: "var(--l-n-600)" }}>
                      <Icon name="credit_card" size={18} />Tu crédito LUFT
                    </span>
                    <Chip tone={next.status === "OVERDUE" ? "red" : "green"}>{next.status === "OVERDUE" ? "En mora" : "Al día"}</Chip>
                  </div>
                  <div className="l-stack" style={{ gap: 2 }}>
                    <span className="l-small">Próxima cuota · {next.sequence} de {rows.length}</span>
                    <div className="l-big-number">{money(installmentReserve)}</div>
                  </div>
                  <div className="l-credit-segs" style={{ gridTemplateColumns: `repeat(${rows.length}, 1fr)` }} aria-label={`${paidCount} de ${rows.length} cuotas pagadas`}>
                    {rows.map((r) => (
                      <i key={r.id} className={isSettled(r) ? "paid" : r.id === next.id ? "now" : ""} />
                    ))}
                  </div>
                  <hr className="l-divider" />
                  <div className="l-row between">
                    <strong style={{ fontSize: 14, fontWeight: 500 }}>Tu plan de pagos</strong>
                    <Link href="/app/credito" className="l-link" style={{ fontSize: 13 }}>Ver plan</Link>
                  </div>
                  <div className="l-row between">
                    <div className="l-stack" style={{ gap: 2 }}><span className="l-small">Vence</span><strong style={{ fontSize: 16, fontWeight: 600 }}>{shortDate(next.dueDate)}</strong></div>
                    <div className="l-stack" style={{ gap: 2, textAlign: "right" }}><span className="l-small">Pagadas</span><strong style={{ fontSize: 16, fontWeight: 600 }}>{paidCount} de {rows.length}</strong></div>
                  </div>
                  <Button href="/app/pagar">Pagar cuota</Button>
                </>
              ) : credit ? (
                <>
                  <div className="l-row between">
                    <span className="l-row" style={{ gap: 8, fontSize: 14, fontWeight: 500, color: "var(--l-n-600)" }}>
                      <Icon name="credit_card" size={18} />Tu crédito LUFT
                    </span>
                    <Chip tone="blue">En trámite</Chip>
                  </div>
                  <div className="l-stack" style={{ gap: 2 }}>
                    <span className="l-small">Solicitud en curso · {installmentsLabel(credit.termMonths)}</span>
                    <div className="l-big-number">{money(credit.amountCOP)}</div>
                  </div>
                  <div className="l-credit-segs" style={{ gridTemplateColumns: `repeat(${Math.max(1, credit.termMonths)}, 1fr)` }} aria-hidden="true">
                    {Array.from({ length: Math.max(1, credit.termMonths) }).map((_, i) => (
                      <i key={i} className={i === 0 ? "now" : ""} />
                    ))}
                  </div>
                  <hr className="l-divider" />
                  <div className="l-row between">
                    <strong style={{ fontSize: 14, fontWeight: 500 }}>Tu plan de pagos</strong>
                    <Link href="/app/credito" className="l-link" style={{ fontSize: 13 }}>Ver plan</Link>
                  </div>
                  <div className="l-row between">
                    <div className="l-stack" style={{ gap: 2 }}><span className="l-small">Estado</span><strong style={{ fontSize: 16, fontWeight: 600 }}>Validación</strong></div>
                    <div className="l-stack" style={{ gap: 2, textAlign: "right" }}><span className="l-small">Cuotas</span><strong style={{ fontSize: 16, fontWeight: 600 }}>0 de {credit.termMonths}</strong></div>
                  </div>
                  <Button href="/app/credito">Continuar validación</Button>
                </>
              ) : (
                <>
                  <div className="l-row between">
                    <span className="l-row" style={{ gap: 8, fontSize: 14, fontWeight: 500, color: "var(--l-n-600)" }}>
                      <Icon name="credit_card" size={18} />Tu crédito LUFT
                    </span>
                    <Chip>Disponible</Chip>
                  </div>
                  <div className="l-stack" style={{ gap: 4 }}>
                    <strong style={{ fontSize: 20, fontWeight: 700, color: "var(--l-n-900)" }}>Empieza tu historial y tu programa</strong>
                    <p className="l-muted">Un crédito pensado para construir tu historial mientras aprendes a manejar tu plata.</p>
                  </div>
                  <Button href="/app/credito" arrow>Ver mi oferta</Button>
                </>
              )}
            </article>
          </Carousel>
        </div>

        <nav className="l-shortcuts" aria-label="Accesos rápidos">
          <Link href="/app/ingresos"><span><Icon name="payments" size={24} /></span>Ingresos</Link>
          <Link href="/app/gastos"><span><Icon name="receipt_long" size={24} /></span>Gastos</Link>
          <Link href="/app/aprender"><span><Icon name="school" size={24} /></span>Aprender</Link>
          <Link href="/app/progreso"><span><Icon name="bar_chart" size={24} /></span>Progreso</Link>
        </nav>

        {ledger?.plan && (
          <section className="l-stack">
            <div className="l-section-title"><h2>Tus gastos de hoy</h2><Link href="/app/gastos">Ver todos</Link></div>
            <article className="l-card">
              <div className="l-row between">
                <div className="l-stack" style={{ gap: 2 }}>
                  <span className="l-small">Hoy llevas</span>
                  <strong style={{ fontSize: 24, lineHeight: "30px", fontWeight: 700 }}>{money(todayTotal)}</strong>
                </div>
                <span className="l-small" style={{ fontWeight: 500 }}>{todayExpenses.length} {todayExpenses.length === 1 ? "gasto" : "gastos"}</span>
              </div>
              {todayExpenses.length > 0 && (
                <div className="l-stacked-bar sm" aria-label="Distribución de gastos de hoy">
                  {[...todayByCategory.entries()].map(([cat, amount]) => (
                    <i key={cat} style={{ width: `${(amount / Math.max(1, todayTotal)) * 100}%`, background: expenseMeta(cat).bar }} />
                  ))}
                </div>
              )}
              {todayExpenses.length > 0 ? (
                <div className="l-tx-list">
                  {todayExpenses.slice(0, 3).map((item) => {
                    const meta = expenseMeta(item.category);
                    return (
                      <div key={item.id} className="l-tx-row">
                        <span className="l-cat-badge" style={{ background: meta.bg, color: meta.ink }}><Icon name={meta.icon} size={20} /></span>
                        <span className="l-grow">
                          <strong>{item.label}</strong>
                          <small>{item.category} · {formatHourCO(item.createdAt)}</small>
                        </span>
                        <strong style={{ fontSize: 14, fontWeight: 500 }}>−{money(item.amountCOP)}</strong>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="l-muted">Aún no has registrado gastos hoy.</p>
              )}
              <Button variant="secondary" href="/app/gastos/nuevo" arrow>Registrar un gasto</Button>
            </article>
          </section>
        )}

        <section className="l-stack">
          <div className="l-section-title"><h2>Tu progreso</h2><Link href="/app/progreso">Ver todo</Link></div>
          <div className="l-card tight">
            <div className="l-row between">
              <Chip tone="blue" large icon="verified_user_fill">Nivel {progress.level}</Chip>
              <Chip tone="amber" large icon="local_fire_department_fill">{streak?.currentDays ?? progress.streakDays ?? 0}</Chip>
            </div>
            <Bar value={percent} tone="violet" label="Experiencia del nivel" />
            <span className="l-small">{progress.toNext} XP para el Nivel {progress.level + 1}</span>
            {loan && (
              <>
                <Staircase
                  steps={planSteps(rows.length, paidCount, next?.sequence ?? null)}
                  label={`${progress.installmentsPaid} de ${installmentsLabel(progress.installmentsTotal)} pagadas`}
                />
                <div className="l-stairs-foot">
                  <span>{progress.installmentsPaid} de {progress.installmentsTotal} cuotas pagadas</span>
                  {progress.installmentsPaid < 3 && <span className="next"><Icon name="workspace_premium" size={14} />Logro en la cuota 3</span>}
                </div>
              </>
            )}
          </div>
        </section>

        <section className="l-stack">
          <div className="l-section-title"><div><h2>Tips de Lufty</h2><span className="l-small">Uno nuevo cada día · desliza para ver más</span></div></div>
          <Carousel label="Tips de Lufty">
            {YOUTH_TIPS.map((tip) => (
              <article className="l-tipcard" key={tip.label}>
                <div className="art" style={{ background: tip.color }}>
                  <Spark size={14} className="spark" style={{ right: 20, top: 24 }} />
                  <Spark size={10} className="spark" style={{ left: 162, top: 22 }} />
                  <Spark size={8} className="spark" style={{ right: 18, top: 108 }} />
                  <Lufty mood={tip.mood} tone="white" width={124} />
                  <span><Icon name={tip.icon} size={28} /></span>
                </div>
                <div className="copy">
                  <span className="l-overline" style={{ color: tip.tint }}>{tip.label}</span>
                  <h3>{tip.title}</h3>
                  <p className="l-small">{tip.body}</p>
                </div>
              </article>
            ))}
          </Carousel>
        </section>
      </div>
    </Screen>
  );
}
