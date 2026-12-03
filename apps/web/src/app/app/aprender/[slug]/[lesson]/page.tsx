"use client";

import "@/app/academia.css";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ExerciseRunner } from "@/components/luft/academia/templates";
import { useLuft } from "@/components/luft/shell";
import { Alert, Button, Card, Celebration, Chip, Header, Icon, Lufty, Screen } from "@/components/luft/ui";
import { exerciseLabel, getLessonById, getModuleBySlug } from "@/lib/academia";
import { api, errorMessage } from "@/lib/api";

type Phase = "video" | "practice" | "done";

export default function LessonPage() {
  const { slug, lesson: lessonId } = useParams<{ slug: string; lesson: string }>();
  const { data, reload } = useLuft();
  const mod = getModuleBySlug(slug);
  const lesson = mod ? getLessonById(mod, decodeURIComponent(lessonId)) : null;

  const [phase, setPhase] = useState<Phase>("video");
  const [videoWatched, setVideoWatched] = useState(false);
  const [exIdx, setExIdx] = useState(0);
  const [firstTryHits, setFirstTryHits] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  if (!mod || !lesson) {
    return (
      <Screen>
        <Header back="/app/aprender" title="Lección no encontrada" />
        <div className="l-body">
          <Card>
            <p className="l-muted">No encontramos esta lección en la Academia LUFT.</p>
            <Button href="/app/aprender">Volver a Aprender</Button>
          </Card>
        </div>
      </Screen>
    );
  }

  const dbMod = data.learning.find((m) => m.slug === mod.slug);
  const lessonIndex = mod.lessons.findIndex((l) => l.id === lesson.id);
  const nextLesson = mod.lessons[lessonIndex + 1] ?? null;

  async function finishLesson(totalHits: number) {
    setSaving(true);
    setSaveError("");
    const scorePct = Math.round((totalHits / Math.max(1, lesson!.exercises.length)) * 100);
    try {
      await api("/luft/lessons/complete", {
        method: "POST",
        body: JSON.stringify({
          ...(dbMod ? { moduleId: dbMod.id } : { moduleSlug: mod!.slug }),
          lessonKey: lesson!.id,
          score: scorePct,
        }),
      });
      await reload();
    } catch (cause) {
      setSaveError(errorMessage(cause));
    } finally {
      setSaving(false);
      setPhase("done");
    }
  }

  function handleExerciseDone(firstTryCorrect: boolean) {
    const updatedHits = firstTryHits + (firstTryCorrect ? 1 : 0);
    setFirstTryHits(updatedHits);
    if (exIdx + 1 < lesson!.exercises.length) {
      setExIdx((i) => i + 1);
    } else {
      void finishLesson(updatedHits);
    }
  }

  if (phase === "done") {
    return (
      <Celebration
        badge="¡Lección completada!"
        title={lesson.cardTitle}
        text={lesson.closingQuote || lesson.singleIdea}
        stats={[
          { label: "Aciertos", value: `${firstTryHits}/${lesson.exercises.length}`, icon: "check_circle" },
          { label: "Nivel", value: String(mod.level), icon: "school" },
        ]}
        next={{
          label: nextLesson ? `Siguiente · Lección ${nextLesson.id}` : "Siguiente paso",
          text: nextLesson ? nextLesson.title : `Reto final del Módulo ${mod.number} (10 preguntas)`,
          icon: nextLesson ? "play_arrow_fill" : "workspace_premium",
        }}
      >
        {saveError && <Alert>{saveError}</Alert>}
        <Button
          variant="white"
          href={nextLesson ? `/app/aprender/${mod.slug}/${nextLesson.id}` : `/app/aprender/${mod.slug}/reto`}
          arrow
        >
          {nextLesson ? `Ir a lección ${nextLesson.id}` : "Ir al reto final"}
        </Button>
        <Button variant="secondary" href={`/app/aprender/${mod.slug}`}>
          Volver al módulo
        </Button>
      </Celebration>
    );
  }

  if (phase === "video") {
    return (
      <Screen>
        <Header
          back={`/app/aprender/${mod.slug}`}
          step={`Lección ${lesson.id} · ${lesson.durationMin} min`}
          progress={25}
          title={lesson.title}
          subtitle={`Módulo ${mod.number} · ${mod.title}`}
        />
        <div className="l-body" style={{ gap: 18 }}>
          <div className="ac-video-box">
            <span className="ac-video-pill">
              <Icon name={videoWatched ? "check_circle" : "play_arrow_fill"} size={15} />
              {videoWatched ? "Concepto revisado" : `Video de lección · ${lesson.durationMin} min`}
            </span>
            <div className="l-row" style={{ gap: 14 }}>
              <Lufty mood="happy" tone="white" width={72} />
              <div className="l-grow">
                <strong style={{ display: "block", fontSize: 20, lineHeight: "26px" }}>{lesson.cardTitle}</strong>
                <span style={{ fontSize: 13, color: "var(--l-blue-50)" }}>Lufty · Academia LUFT</span>
              </div>
            </div>
            <p style={{ fontSize: 15, lineHeight: "22px", color: "#fff" }}>{lesson.singleIdea}</p>
            {!videoWatched && (
              <Button variant="white" onClick={() => setVideoWatched(true)}>
                Marcar video como visto
              </Button>
            )}
          </div>

          <Card>
            <span className="l-overline">OBJETIVO DE LA LECCIÓN</span>
            <p style={{ fontSize: 15, lineHeight: "22px", color: "var(--l-n-900)" }}>{lesson.objective}</p>
            <hr className="l-divider" />
            <span className="l-overline">ACTIVIDADES AL FINALIZAR ({lesson.exercises.length})</span>
            <div className="l-stack" style={{ gap: 8 }}>
              {lesson.exercises.map((ex, idx) => (
                <div key={ex.id} className="l-row" style={{ gap: 10 }}>
                  <span className="l-icon-box sm">{idx + 1}</span>
                  <span style={{ fontSize: 14, fontWeight: 500 }}>{exerciseLabel(ex)}</span>
                </div>
              ))}
            </div>
          </Card>

          <Button arrow onClick={() => { setVideoWatched(true); setPhase("practice"); }}>
            Empezar las 3 actividades
          </Button>
        </div>
      </Screen>
    );
  }

  const currentExercise = lesson.exercises[exIdx];
  const progressPct = Math.round(((exIdx + 1) / Math.max(1, lesson.exercises.length)) * 100);

  return (
    <Screen>
      <Header
        back
        onBack={() => (exIdx === 0 ? setPhase("video") : setExIdx((i) => i - 1))}
        step={`Actividad ${exIdx + 1} de ${lesson.exercises.length}`}
        progress={progressPct}
        title={lesson.cardTitle}
        subtitle={`PRÁCTICA · ${exerciseLabel(currentExercise).toUpperCase()}`}
      />
      <div className="l-body" style={{ gap: 16 }}>
        <div className="l-row between">
          <Chip tone="blue">Lección {lesson.id}</Chip>
          <span className="l-small">Sin vidas · intenta las veces que quieras</span>
        </div>
        {saving ? (
          <Card className="l-center" style={{ padding: 32 }}>
            <Lufty mood="happy" tone="blue" width={72} motion="hop" />
            <strong>Guardando tu progreso…</strong>
          </Card>
        ) : (
          <ExerciseRunner exercise={currentExercise} onComplete={handleExerciseDone} />
        )}
      </div>
    </Screen>
  );
}
