"use client";

import "@/app/academia.css";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useLuft } from "@/components/luft/shell";
import { UnlockAccess } from "@/components/luft/unlock-access";
import { Bar, Button, Card, Chip, Header, Icon, Screen } from "@/components/luft/ui";
import { getModuleBySlug, getModuleProgress } from "@/lib/academia";
import { isLimitedSenior } from "@/lib/experience";

export default function ModuleDetailPage() {
  const router = useRouter();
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

  if (isLimitedSenior(data) && mod.number >= 2) {
    return (
      <UnlockAccess
        variant="route"
        lockedModuleTitle={mod.title}
        onClose={() => router.push("/app/aprender")}
      />
    );
  }

  const prog = getModuleProgress(mod, data.learning);
  const pct = Math.round((prog.completedCount / Math.max(1, prog.totalLessons)) * 100);
  const nextLesson = mod.lessons.find((l) => !prog.completedKeys.has(l.id)) ?? mod.lessons[0];

  const ctaHref = prog.allLessonsDone
    ? `/app/aprender/${mod.slug}/reto`
    : `/app/aprender/${mod.slug}/${nextLesson.id}`;
  const ctaLabel = prog.completed
    ? "Repasar el reto final"
    : prog.allLessonsDone
      ? "Empezar reto final (10 preguntas)"
      : prog.completedCount > 0
        ? `Continuar lección ${nextLesson.id}`
        : `Empezar lección ${mod.lessons[0].id}`;

  return (
    <Screen className="d-wide">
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

      <div className="l-body" style={{ gap: 20, paddingBottom: 108 }}>
        {/* Progress and Reward Card (Figma: 1784:39806) */}
        <Card style={{ borderRadius: 24, border: "1px solid #F1F4F9" }}>
          <div className="l-row" style={{ gap: 14 }}>
            <span className="l-ring">{prog.completedCount}/{prog.totalLessons}</span>
            <div className="l-grow l-stack" style={{ gap: 6 }}>
              <strong style={{ fontSize: 16, color: "#111C30" }}>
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
              <strong style={{ display: "block", fontSize: 15, color: "#111C30" }}>Insignia {mod.medal}</strong>
              <small className="l-small">Al aprobar el reto final (8 de 10)</small>
            </div>
            <Chip tone="violet" icon="diamond_fill">+30 XP</Chip>
          </div>
        </Card>

        {/* About This Module (Figma: Sobre este módulo 20px + 14px #4B5870) */}
        {mod.openingMessage && (
          <div className="l-stack" style={{ gap: 8 }}>
            <h2 style={{ fontSize: 20, lineHeight: "26px", fontWeight: 600, color: "#111C30", margin: 0 }}>
              Sobre este módulo
            </h2>
            <p style={{ fontSize: 14, lineHeight: "20px", color: "#4B5870", margin: 0 }}>
              {mod.openingMessage}
            </p>
          </div>
        )}

        {/* Lesson Path (Figma: Tu ruta de lecciones + Footnote + Lesson List r=20) */}
        <div className="l-stack" style={{ gap: 12 }}>
          <div className="l-row between">
            <h2 style={{ fontSize: 20, lineHeight: "26px", fontWeight: 600, color: "#111C30", margin: 0 }}>
              Tu ruta de lecciones
            </h2>
            <span style={{ fontSize: 14, fontWeight: 500, color: "#4B5870" }}>
              {prog.completedCount} de {prog.totalLessons} · {mod.durationMin} min
            </span>
          </div>

          <div className="l-row" style={{ gap: 6, color: "#4B5870", fontSize: 12 }}>
            <Icon name="info" size={14} />
            <span>Cada lección se desbloquea al terminar la anterior.</span>
          </div>

          <Card className="flush" style={{ borderRadius: 20, overflow: "hidden" }}>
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
                  <Link
                    key={lesson.id}
                    href={`/app/aprender/${mod.slug}/${lesson.id}`}
                    className={isNext ? "now" : ""}
                    style={isNext ? { background: "#E9EEFF" } : undefined}
                  >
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
                <Link
                  href={`/app/aprender/${mod.slug}/reto`}
                  className={!prog.quizPassed ? "now" : ""}
                  style={!prog.quizPassed ? { background: "#E9EEFF" } : undefined}
                >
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
      </div>

      {/* Bottom Fade + Primary Button (Figma: Bottom Fade 120px + Primary Button 54px pill) */}
      <div
        style={{
          position: "sticky",
          bottom: 0,
          left: 0,
          right: 0,
          padding: "24px 16px 20px",
          background: "linear-gradient(180deg, rgba(248,250,252,0) 0%, #F8FAFC 42%, #F8FAFC 100%)",
          zIndex: 10,
        }}
      >
        <Button href={ctaHref} arrow>
          {ctaLabel}
        </Button>
      </div>
    </Screen>
  );
}
