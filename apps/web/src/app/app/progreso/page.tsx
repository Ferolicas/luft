"use client";

import Link from "next/link";
import { useLuft } from "@/components/luft/shell";
import { Bar, Card, Chip, Header, Icon, Lufty, Screen, Staircase, Tip } from "@/components/luft/ui";
import { installmentsLabel, isSettled, nextInstallment, planSteps } from "@/lib/credit";
import { isYouthGoal } from "@/lib/experience";

const MEDAL = { blue: "blue", green: "green", gold: "gold", violet: "violet" } as const;

export default function ProgressPage() {
  const { data } = useLuft();
  const { progress, credit } = data;
  const isYouth = isYouthGoal(data.journey.classification?.goal) || data.route?.categoryCode === "JOVEN";
  const installments = credit?.loan?.installments ?? [];
  const next = nextInstallment(credit);
  const percent = ((progress.xp - progress.floorXp) / Math.max(1, progress.nextLevelXp - progress.floorXp)) * 100;
  const missions = isYouth ? progress.missions.filter((m) => m.key !== "profile") : progress.missions;
  const daysLeft = Math.max(1, 7 - ((new Date().getDay() + 6) % 7));

  return (
    <Screen className="d-progress">
      <Header back="/app" topTitle="Mi progreso">
        <div className="l-level-ring" style={{ "--p": percent } as React.CSSProperties}><Lufty tone="white" width={92} /></div>
        <span className="l-level-tag"><Icon name="verified_user" size={14} />NIVEL {progress.level}</span>
        <div style={{ fontSize: 26, lineHeight: "32px", fontWeight: 700, margin: "12px 0 16px" }}>
          {isYouth && progress.level === 1 ? "Explorador financiero" : progress.title}
        </div>
      </Header>
      <div className="l-body tabbed" style={{ gap: 24 }}>
        <Card className="tight"><div className="l-stats">
          <div><span className="l-icon-box round amber"><Icon name="local_fire_department_fill" size={20} /></span><strong>{progress.streakDays}</strong><small>Racha</small></div>
          <div><span className="l-icon-box round violet"><Icon name="paid" size={20} /></span><strong>{progress.xp}</strong><small>XP total</small></div>
          <div><span className="l-icon-box round"><Icon name="verified_user" size={20} /></span><strong>{progress.badgesEarned}/{progress.badges.length}</strong><small>Insignias</small></div>
        </div></Card>

        <section className="l-stack">
          <div className="l-section-title"><h2>Tu progreso</h2></div>
          <Card className="tight">
            <div className="l-row between"><Chip tone="blue" large icon="verified_user_fill">Nivel {progress.level}</Chip><Chip tone="amber" large icon="local_fire_department_fill">{progress.paymentStreak}</Chip></div>
            <Bar value={percent} tone="violet" label="Experiencia del nivel" />
            <span className="l-small">{progress.toNext} XP para el Nivel {progress.level + 1}</span>
            {installments.length > 0 ? <>
              <Staircase steps={planSteps(installments.length, installments.filter(isSettled).length, next?.sequence ?? null)} label={`${progress.installmentsPaid} de ${installmentsLabel(progress.installmentsTotal)} pagadas`} />
              <span className="l-small" style={{ fontWeight: 500 }}>{progress.installmentsPaid} de {installmentsLabel(progress.installmentsTotal)} pagadas</span>
            </> : <span className="l-small">Cuando actives tu crédito verás aquí tu escalera de cuotas.</span>}
          </Card>
        </section>

        <section className="l-stack">
          <div className="l-section-title">
            <h2>Misiones de la semana</h2>
            <span className="l-small l-row" style={{ gap: 4 }}><Icon name="schedule" size={14} />Quedan {daysLeft} {daysLeft === 1 ? "día" : "días"}</span>
          </div>
          <Card className="flush"><div className="l-list">{missions.map((mission) => (
            <Link href={mission.href} key={mission.key} className="l-mission-row">
              <span className={`l-icon-box round ${mission.done ? "green" : ""}`}><Icon name={mission.done ? "check_circle" : mission.key === "lesson" ? "eco" : mission.key === "profile" ? "person" : "account_balance_wallet"} size={20} /></span>
              <span className="l-grow l-stack" style={{ gap: 6 }}>
                <strong style={{ fontSize: 15 }}>{mission.title}</strong>
                <div className="l-row" style={{ gap: 8 }}>
                  <div className="l-grow"><Bar value={mission.done ? 100 : 12} tone={mission.done ? "green" : "blue"} label={mission.title} /></div>
                  <small style={{ whiteSpace: "nowrap" }}>{mission.done ? "Lista" : mission.detail ?? "Pendiente"}</small>
                </div>
              </span>
              {mission.xp > 0 ? <Chip tone="violet" large icon="diamond_fill">+{mission.xp}</Chip> : <Icon name="chevron_right" />}
            </Link>
          ))}</div></Card>
        </section>

        <section className="l-stack">
          <div className="l-section-title"><h2>Muro de logros</h2><Chip tone="blue">{progress.badgesEarned} de {progress.badges.length}</Chip></div>
          <Card>
            {progress.badges.some((b) => b.earned) && (() => {
              const latest = [...progress.badges].reverse().find((b) => b.earned)!;
              return (
                <div className="l-row" style={{ gap: 10, padding: "12px 14px", borderRadius: 14, background: "#F1EEFF" }}>
                  <span style={{ color: "#7657F5", display: "inline-flex" }}><Icon name="verified_user" size={18} /></span>
                  <div className="l-grow">
                    <strong style={{ display: "block", fontSize: 13, color: "#111C30" }}>Nueva medalla: {latest.title}</strong>
                    <small style={{ fontSize: 12, color: "#4B5870" }}>{latest.hint} · +20 XP</small>
                  </div>
                </div>
              );
            })()}
            <div className="l-medals">{progress.badges.map((badge) => (
            // eslint-disable-next-line @next/next/no-img-element
            <div key={badge.key} className={badge.earned ? "" : "locked"}><img src={`/luft/medal-${badge.earned ? MEDAL[badge.tone] : badge.progress ? "progress" : "locked"}.svg`} alt={badge.earned ? "Insignia obtenida" : "Insignia bloqueada"} /><strong>{badge.title}</strong><small style={badge.progress ? { color: "var(--l-amber-500)" } : undefined}>{badge.progress ?? badge.hint}</small></div>
          ))}</div></Card>
          <Tip>
            {isYouth
              ? "La XP se gana con las lecciones y los módulos de Aprender. Pagar a tiempo y avanzar en tus metas suman insignias y progreso."
              : "La XP se gana con las lecciones y los módulos de Aprender. Pagar a tiempo y completar tu perfil financiero suman insignias y progreso."}
          </Tip>
        </section>
      </div>
    </Screen>
  );
}
