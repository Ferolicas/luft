"use client";

import "@/app/academia.css";
import Link from "next/link";
import { useState } from "react";
import { firstName, useLuft } from "@/components/luft/shell";
import { UnlockAccess } from "@/components/luft/unlock-access";
import { Bar, Button, Card, Chip, Header, Icon, Lufty, Screen, Sheet } from "@/components/luft/ui";
import { isLimitedSenior } from "@/lib/experience";
import {
  ACADEMIA_LEVELS,
  ACADEMIA_MODULES,
  getModuleProgress,
  isLevelCompleted,
  isLevelUnlocked,
  isModuleUnlocked,
  isSendaCompleted,
  readSendaPrefs,
  saveSendaPref,
  type LevelInfo,
} from "@/lib/academia";

export default function LearnPage() {
  const { user, data } = useLuft();
  const limited = isLimitedSenior(data);
  const [filterLevel, setFilterLevel] = useState<number>(0);
  const [sendaPrefs, setSendaPrefs] = useState<Record<number, "A" | "B">>(() => readSendaPrefs());
  const [pickingLevel, setPickingLevel] = useState<LevelInfo | null>(null);
  const [lockedPreviewTitle, setLockedPreviewTitle] = useState<string | null>(null);

  if (lockedPreviewTitle) {
    return (
      <UnlockAccess
        variant="route"
        lockedModuleTitle={lockedPreviewTitle}
        onClose={() => setLockedPreviewTitle(null)}
      />
    );
  }

  const learning = data.learning;
  const totalMedals = ACADEMIA_MODULES.filter((m) => getModuleProgress(m, learning).completed).length;

  // Encuentra el próximo módulo / lección recomendada para el card de acceso rápido
  const nextModule =
    ACADEMIA_MODULES.find((m) => {
      const unlocked = isModuleUnlocked(m, learning, sendaPrefs);
      const prog = getModuleProgress(m, learning);
      return unlocked && !prog.completed;
    }) ?? ACADEMIA_MODULES[0];
  const nextProg = getModuleProgress(nextModule, learning);
  const nextLesson =
    nextModule.lessons.find((l) => !nextProg.completedKeys.has(l.id)) ?? nextModule.lessons[0];

  function chooseSenda(level: number, senda: "A" | "B") {
    saveSendaPref(level, senda);
    setSendaPrefs((prev) => ({ ...prev, [level]: senda }));
    setPickingLevel(null);
  }

  const visibleLevels = filterLevel === 0 ? ACADEMIA_LEVELS : ACADEMIA_LEVELS.filter((l) => l.level === filterLevel);

  return (
    <Screen className="d-learn">
      <Header title="Aprender" subtitle="Escuela LUFT · aprende a tu ritmo" />

      <div className="l-body tabbed" style={{ gap: 20 }}>
        {/* Daily Goal Card (Figma: Normal · Learning / Modules) */}
        <Card style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 14, padding: 18, borderRadius: 24, border: "1px solid #F1F4F9" }}>
          <span style={{ width: 72, height: 72, borderRadius: 999, background: "#E9EEFF", display: "grid", placeItems: "center", flexShrink: 0 }}>
            <Lufty mood="happy" tone="blue" width={54} />
          </span>
          <div className="l-grow l-stack" style={{ gap: 4 }}>
            <div className="l-row between">
              <strong style={{ fontSize: 16, lineHeight: "21px", color: "#111C30" }}>
                ¡Arranquemos, {firstName(user.fullName)}!
              </strong>
              <Chip tone="amber" icon="local_fire_department_fill">{data.progress.streakDays}</Chip>
            </div>
            <span className="l-small">
              {data.progress.xp} XP · {totalMedals} de {ACADEMIA_MODULES.length} medallas
            </span>
          </div>
        </Card>

        {/* Tarjeta de continuar (Figma: Card + Current Lesson #E9EEFF) */}
        <Card style={{ borderRadius: 24, padding: 20, gap: 14 }}>
          <div className="l-row between">
            <span className="l-small" style={{ color: "#111C30", fontWeight: 500 }}>
              {nextModule.title} · {nextProg.allLessonsDone ? "Reto final" : `Lección ${nextLesson.id} · ${nextLesson.durationMin} min`}
            </span>
            <span className="l-small" style={{ fontWeight: 600, color: "#1342D3" }}>
              {nextProg.completedCount}/{nextProg.totalLessons}
            </span>
          </div>
          <Bar value={(nextProg.completedCount / Math.max(1, nextProg.totalLessons)) * 100} tone="blue" label="Avance del módulo actual" />
          <div style={{ background: "#E9EEFF", borderRadius: 16, padding: 12, display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ width: 44, height: 44, borderRadius: 12, background: "#1342D3", color: "#FFFFFF", display: "grid", placeItems: "center", flexShrink: 0 }}>
              <Icon name={nextProg.allLessonsDone ? "workspace_premium" : "play_arrow_fill"} size={22} />
            </span>
            <div className="l-grow">
              <span style={{ display: "block", fontSize: 11, fontWeight: 700, letterSpacing: ".04em", textTransform: "uppercase", color: "#1342D3" }}>
                {nextProg.allLessonsDone ? "RETO FINAL · 10 PREGUNTAS" : `NIVEL ${nextModule.level} · MÓDULO ${nextModule.number}`}
              </span>
              <strong style={{ display: "block", fontSize: 16, lineHeight: "21px", color: "#111C30", marginTop: 2 }}>
                {nextProg.allLessonsDone ? `Reto final: ${nextModule.title}` : nextLesson.title}
              </strong>
            </div>
          </div>
          <Button
            href={nextProg.allLessonsDone ? `/app/aprender/${nextModule.slug}/reto` : `/app/aprender/${nextModule.slug}/${nextLesson.id}`}
            arrow
          >
            {nextProg.allLessonsDone ? "Hacer reto final" : nextProg.completedCount > 0 ? "Continuar lección" : "Empezar ahora"}
          </Button>
        </Card>

        {/* Filtros por nivel */}
        <div className="l-pills" role="group" aria-label="Filtrar por nivel">
          <button type="button" aria-pressed={filterLevel === 0} onClick={() => setFilterLevel(0)}>Todos</button>
          {ACADEMIA_LEVELS.map((lvl) => (
            <button key={lvl.level} type="button" aria-pressed={filterLevel === lvl.level} onClick={() => setFilterLevel(lvl.level)}>
              Nivel {lvl.level}
            </button>
          ))}
        </div>

        {/* Niveles, Sendas y Módulos */}
        {visibleLevels.map((lvl) => {
          const unlocked = isLevelUnlocked(lvl.level, learning);
          const completed = isLevelCompleted(lvl.level, learning);
          const chosenSenda = sendaPrefs[lvl.level];
          const sendaADone = lvl.sendas ? isSendaCompleted(lvl.level, "A", learning) : false;
          const sendaBDone = lvl.sendas ? isSendaCompleted(lvl.level, "B", learning) : false;
          const levelModules = ACADEMIA_MODULES.filter((m) => m.level === lvl.level);

          // Ordena los módulos según la senda elegida (si eligió B, muestra B primero)
          const orderedModules =
            lvl.sendas && chosenSenda === "B"
              ? [...levelModules.filter((m) => m.senda === "B"), ...levelModules.filter((m) => m.senda === "A")]
              : levelModules;

          return (
            <section key={lvl.level} className="l-stack" style={{ gap: 12 }}>
              <div className="ac-level-head">
                <div>
                  <h2>{lvl.name}</h2>
                  <p className="ac-level-sub">{lvl.subtitle}</p>
                </div>
                {completed ? (
                  <Chip tone="green" icon="check_circle">Completo</Chip>
                ) : !unlocked ? (
                  <Chip icon="lock">Bloqueado</Chip>
                ) : lvl.optional ? (
                  <Chip tone="violet">Opcional</Chip>
                ) : null}
              </div>

              {/* Bloque de Elección de senda (Nivel 2 y Nivel 3) */}
              {lvl.sendas && unlocked && !completed && (
                <div className="ac-senda-banner">
                  <div className="l-row between">
                    <strong style={{ fontSize: 15 }}>
                      {!chosenSenda
                        ? "Elige por cuál senda empezar"
                        : chosenSenda === "A" && sendaADone && !sendaBDone
                          ? "¡Senda A completada! Ahora sigue con la Senda B"
                          : chosenSenda === "B" && sendaBDone && !sendaADone
                            ? "¡Senda B completada! Ahora sigue con la Senda A"
                            : `Senda ${chosenSenda} en curso`}
                    </strong>
                    <button type="button" className="l-link" style={{ fontSize: 13 }} onClick={() => setPickingLevel(lvl)}>
                      {chosenSenda ? "Cambiar orden" : "Elegir senda"}
                    </button>
                  </div>
                  <div className="ac-senda-grid">
                    {(["A", "B"] as const).map((key) => {
                      const info = lvl.sendas![key];
                      const done = key === "A" ? sendaADone : sendaBDone;
                      const active = chosenSenda === key && !done;
                      return (
                        <button
                          key={key}
                          type="button"
                          className={`ac-senda-card ${done ? "done" : active ? "active" : ""}`}
                          onClick={() => chooseSenda(lvl.level, key)}
                        >
                          <div className="l-row between">
                            <Chip tone={done ? "green" : active ? "blue" : ""}>Senda {key}</Chip>
                            {done && <Icon name="check_circle" size={16} />}
                          </div>
                          <strong>{info.title.replace(/^Senda [AB] · /, "")}</strong>
                          <small>{info.subtitle}</small>
                        </button>
                      );
                    })}
                  </div>
                  <p className="l-small">
                    Al terminar una senda pasas automáticamente a la otra. Completa ambas para desbloquear el Nivel {lvl.level + 1}.
                  </p>
                </div>
              )}

              {/* Lista de módulos del nivel */}
              <div className="l-stack" style={{ gap: 10 }}>
                {orderedModules.map((mod) => {
                  const prog = getModuleProgress(mod, learning);
                  const gatedByTrial = limited && mod.number >= 2;
                  const modOpen = !gatedByTrial && isModuleUnlocked(mod, learning, sendaPrefs);
                  const isCurrent = !gatedByTrial && mod.slug === nextModule.slug;
                  const pct = Math.round((prog.completedCount / Math.max(1, prog.totalLessons)) * 100);

                  const content = (
                    <>
                      <div className="l-row between">
                        <div className="l-row" style={{ gap: 8 }}>
                          <span className={`l-icon-box sm ${prog.completed && !gatedByTrial ? "green" : ""}`}>
                            <Icon name={prog.completed && !gatedByTrial ? "check_circle" : modOpen ? "school" : "lock"} size={16} />
                          </span>
                          <span className="l-overline">
                            MÓDULO {mod.number}{mod.senda ? ` · SENDA ${mod.senda}` : ""}
                          </span>
                        </div>
                        {gatedByTrial ? (
                          <Chip icon="lock">Disponible con tu plan</Chip>
                        ) : prog.completed ? (
                          <Chip tone="green" icon="workspace_premium">{mod.medal}</Chip>
                        ) : !modOpen ? (
                          <Chip icon="lock">Bloqueado</Chip>
                        ) : (
                          <span className="l-small" style={{ fontWeight: 600, color: "var(--l-blue-500)" }}>
                            {prog.completedCount}/{prog.totalLessons}
                          </span>
                        )}
                      </div>

                      <div>
                        <strong style={{ display: "block", fontSize: 17, lineHeight: "22px", fontWeight: 700 }}>{mod.title}</strong>
                        <p className="l-small" style={{ marginTop: 4 }}>
                          {mod.lessons.length} lecciones · {mod.durationMin} min · Reto final: {mod.p10.title}
                        </p>
                      </div>

                      {modOpen && <Bar value={prog.completed ? 100 : pct} tone={prog.completed ? "green" : "blue"} label={mod.title} />}
                    </>
                  );

                  return gatedByTrial ? (
                    <button
                      key={mod.slug}
                      type="button"
                      className="ac-mod-card locked"
                      style={{ textAlign: "left", cursor: "pointer", width: "100%" }}
                      onClick={() => setLockedPreviewTitle(mod.title)}
                    >
                      {content}
                    </button>
                  ) : modOpen ? (
                    <Link key={mod.slug} href={`/app/aprender/${mod.slug}`} className={`ac-mod-card ${isCurrent ? "current" : ""}`}>
                      {content}
                    </Link>
                  ) : (
                    <div key={mod.slug} className="ac-mod-card locked" aria-disabled="true">
                      {content}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {pickingLevel?.sendas && (
        <Sheet title={`Elige tu senda · Nivel ${pickingLevel.level}`} onClose={() => setPickingLevel(null)}>
          <div className="l-sheet-title">
            <h2>Elige tu senda</h2>
            <button type="button" className="l-round light" aria-label="Cerrar" onClick={() => setPickingLevel(null)}>
              <Icon name="close" />
            </button>
          </div>
          <p className="l-muted">
            Tú decides en qué orden completar el Nivel {pickingLevel.level}. Al terminar una senda pasarás automáticamente a la siguiente.
          </p>
          <div className="l-stack" style={{ gap: 10 }}>
            {(["A", "B"] as const).map((key) => {
              const s = pickingLevel.sendas![key];
              return (
                <button
                  key={key}
                  type="button"
                  className={`ac-senda-card ${sendaPrefs[pickingLevel.level] === key ? "active" : ""}`}
                  onClick={() => chooseSenda(pickingLevel.level, key)}
                >
                  <Chip tone="blue">Senda {key}</Chip>
                  <strong style={{ fontSize: 16 }}>{s.title}</strong>
                  <small>{s.subtitle}</small>
                </button>
              );
            })}
          </div>
        </Sheet>
      )}
    </Screen>
  );
}
