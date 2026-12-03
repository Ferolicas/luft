"use client";

import "@/app/academia.css";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useLuft } from "@/components/luft/shell";
import { Bar, Button, Card, Chip, Header, Icon, Lufty, Screen } from "@/components/luft/ui";
import { getModuleBySlug, getModuleProgress } from "@/lib/academia";

export default function ModuleDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data } = useLuft();
  const mod = getModuleBySlug(slug);

  if (!mod) {
    return (
      <Screen>
        <Header back="/app/aprender" title="Módulo no encontrado" />
        <div className="l-body">
          <Card>
            <p className="l-muted">No encontramos este módulo en la Academia LUFT.</p>
            <Button href="/app/aprender">Volver a Aprender</Button>
          </Card>
        </div>
      </Screen>
    );
  }

  const prog = getModuleProgress(mod, data.learning);
  const pct = Math.round((prog.completedCount / Math.max(1, prog.totalLessons)) * 100);
  const nextLesson = mod.lessons.find((l) => !prog.completedKeys.has(l.id)) ?? mod.lessons[0];

  return (
    <Screen>
      <Header back="/app/aprender" title={mod.title}>
        <div className="l-module-hero">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/luft/modulo-score.svg" alt="" />
          <span className="l-pill-dark">
            MÓDULO {mod.number} · NIVEL {mod.level}{mod.senda ? ` · SENDA ${mod.senda}` : ""}
          </span>
        </div>
        <div className="l-meta-row">
          <span><Icon name="play_arrow_fill" size={15} />{mod.lessons.length} lecciones</span>
          <span><Icon name="schedule" size={15} />{mod.durationMin} min</span>
          <span><Icon name="school" size={15} />Nivel {mod.level}</span>
        </div>
      </Header>

      <div className="l-body" style={{ gap: 18 }}>
        {/* Tarjeta de progreso y medalla */}
        <Card>
          <div className="l-row" style={{ gap: 14 }}>
            <span className="l-ring">{prog.completedCount}/{prog.totalLessons}</span>
            <div className="l-grow l-stack" style={{ gap: 6 }}>
              <strong style={{ fontSize: 16 }}>
                {prog.completed
                  ? "Módulo completado"
                  : prog.allLessonsDone
                    ? "Listo para el reto final"
                    : prog.completedCount > 0
                      ? "En progreso"
                      : "Aún no empiezas"}
              </strong>
              <span className="l-small">
                {prog.completedCount} de {prog.totalLessons} lecciones · {mod.durationMin} min en total
              </span>
              <Bar value={pct} tone={prog.completed ? "green" : "blue"} label="Progreso del módulo" />
            </div>
          </div>

          <hr className="l-divider" />

          <div className="l-reward">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/luft/medal-${prog.completed ? "blue" : "locked"}.svg`} alt="" />
            <div className="l-grow">
              <span className="l-overline" style={{ color: "var(--l-amber-500)" }}>MEDALLA DEL MÓDULO</span>
              <strong style={{ display: "block", fontSize: 15 }}>Insignia {mod.medal}</strong>
              <small className="l-small">Al aprobar el reto final (8 de 10)</small>
            </div>
            <Chip tone="violet" icon="diamond_fill">+30 XP</Chip>
          </div>
        </Card>

        {/* Mensaje de apertura de Lufty */}
        {mod.openingMessage && (
          <div className="ac-chat-bubble">
            <Lufty mood="happy" tone="blue" width={48} />
            <div className="l-grow">
              <strong style={{ display: "block", fontSize: 12, color: "var(--l-blue-500)", marginBottom: 4 }}>Sobre este módulo</strong>
              <span>{mod.openingMessage}</span>
            </div>
          </div>
        )}

        {/* CTA principal */}
        <Button
          href={
            prog.allLessonsDone
              ? `/app/aprender/${mod.slug}/reto`
              : `/app/aprender/${mod.slug}/${nextLesson.id}`
          }
          arrow
        >
          {prog.completed
            ? "Repasar el reto final"
            : prog.allLessonsDone
              ? "Empezar reto final (10 preguntas)"
              : prog.completedCount > 0
                ? `Continuar lección ${nextLesson.id}`
                : `Empezar lección ${mod.lessons[0].id}`}
        </Button>

        {/* Lista de lecciones + Reto final */}
        <Card className="flush">
          <div className="l-list">
            {mod.lessons.map((lesson, idx) => {
              const done = prog.completedKeys.has(lesson.id);
              const prevDone = idx === 0 || prog.completedKeys.has(mod.lessons[idx - 1].id);
              const unlocked = done || prevDone;
              const isNext = !done && unlocked;

              const inner = (
                <>
                  <span className={`l-icon-box sm round ${done ? "green" : ""}`}>
                    {done ? <Icon name="check_circle" size={18} /> : <strong>{idx + 1}</strong>}
                  </span>
                  <span className="l-grow">
                    <strong>{lesson.title}</strong>
                    <small>Video · 3 actividades · {lesson.durationMin} min</small>
                  </span>
                  {unlocked ? (
                    <span className={isNext ? "l-play" : ""}>
                      <Icon name={isNext ? "play_arrow_fill" : "chevron_right"} size={isNext ? 22 : 18} />
                    </span>
                  ) : (
                    <Icon name="lock" size={18} />
                  )}
                </>
              );

              return unlocked ? (
                <Link key={lesson.id} href={`/app/aprender/${mod.slug}/${lesson.id}`} className={isNext ? "now" : ""}>
                  {inner}
                </Link>
              ) : (
                <div key={lesson.id} className="locked" aria-disabled="true">
                  {inner}
                </div>
              );
            })}

            {/* Fila del Reto final del módulo */}
            {prog.allLessonsDone ? (
              <Link href={`/app/aprender/${mod.slug}/reto`} className={!prog.quizPassed ? "now" : ""}>
                <span className={`l-icon-box sm round ${prog.quizPassed ? "green" : "amber"}`}>
                  <Icon name="workspace_premium" size={18} />
                </span>
                <span className="l-grow">
                  <strong>Reto final del módulo</strong>
                  <small>10 preguntas (incluye {mod.p10.title}) · Medalla {mod.medal}</small>
                </span>
                <Icon name="chevron_right" size={18} />
              </Link>
            ) : (
              <div className="locked" aria-disabled="true">
                <span className="l-icon-box sm round amber"><Icon name="workspace_premium" size={18} /></span>
                <span className="l-grow">
                  <strong>Reto final del módulo</strong>
                  <small>10 preguntas · Completa las {mod.lessons.length} lecciones para abrirlo</small>
                </span>
                <Icon name="lock" size={18} />
              </div>
            )}
          </div>
        </Card>
      </div>
    </Screen>
  );
}
