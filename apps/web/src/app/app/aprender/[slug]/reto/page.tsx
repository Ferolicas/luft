"use client";

import "@/app/academia.css";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { FinalModuleGame } from "@/components/luft/academia/final-games";
import { FeedbackSheet } from "@/components/luft/academia/templates";
import { useLuft } from "@/components/luft/shell";
import { Alert, Button, Card, Celebration, Header, Icon, Lufty, Screen } from "@/components/luft/ui";
import { ACADEMIA_MODULES, getModuleBySlug } from "@/lib/academia";
import { api, errorMessage } from "@/lib/api";

const PASS_THRESHOLD = 8;

export default function ModuleQuizPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data, reload } = useLuft();
  const mod = getModuleBySlug(slug);

  const [step, setStep] = useState(0); // 0..8 = P1..P9, 9 = P10 final minigame, 10 = result
  const [picked, setPicked] = useState<number | null>(null);
  const [answered, setAnswered] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [missedLessonRefs, setMissedLessonRefs] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  if (!mod) {
    return (
      <Screen>
        <Header back="/app/aprender" title="Reto no encontrado" />
        <div className="l-body">
          <Card>
            <p className="l-muted">No encontramos este reto en la Academia LUFT.</p>
            <Button href="/app/aprender">Volver a Aprender</Button>
          </Card>
        </div>
      </Screen>
    );
  }

  const dbMod = data.learning.find((m) => m.slug === mod.slug);
  const totalQuestions = mod.quiz.length + 1; // 9 + P10 = 10
  const nextModule = ACADEMIA_MODULES.find((m) => m.number === mod.number + 1) ?? null;

  function checkAnswer() {
    if (picked == null || answered) return;
    const q = mod!.quiz[step];
    setAnswered(true);
    if (picked === q.correct) {
      setCorrectCount((c) => c + 1);
    } else if (q.lessonRef && !missedLessonRefs.includes(q.lessonRef)) {
      setMissedLessonRefs((prev) => [...prev, q.lessonRef!]);
    }
  }

  function advanceFromQuestion() {
    setPicked(null);
    setAnswered(false);
    setStep((s) => s + 1);
  }

  async function finishQuiz(p10Passed: boolean) {
    const finalScore = correctCount + (p10Passed ? 1 : 0);
    setCorrectCount(finalScore);
    const passed = finalScore >= PASS_THRESHOLD;
    if (passed) {
      setSaving(true);
      setSaveError("");
      try {
        await api("/luft/learning/complete", {
          method: "POST",
          body: JSON.stringify({
            ...(dbMod ? { moduleId: dbMod.id } : { moduleSlug: mod!.slug }),
            lessonKey: "quiz",
            score: finalScore * 10,
          }),
        });
        await reload();
      } catch (cause) {
        setSaveError(errorMessage(cause));
      } finally {
        setSaving(false);
      }
    }
    setStep(totalQuestions);
  }

  function retryQuiz() {
    setStep(0);
    setPicked(null);
    setAnswered(false);
    setCorrectCount(0);
    setMissedLessonRefs([]);
    setSaveError("");
  }

  // Pantalla de resultado (Aprobado ≥ 8/10 o No aprobado < 8/10)
  if (step >= totalQuestions) {
    const passed = correctCount >= PASS_THRESHOLD;
    if (passed) {
      return (
        <Celebration
          badge={`Medalla desbloqueada: ${mod.medal}`}
          title={`¡Dominas ${mod.title}!`}
          text={mod.closingMessage || `Respondiste ${correctCount} de ${totalQuestions} bien (${correctCount * 10}%).`}
          stats={[
            { label: "Aciertos", value: `${correctCount}/${totalQuestions}`, icon: "check_circle" },
            { label: "XP ganado", value: "+30 XP", icon: "diamond_fill" },
          ]}
          next={{
            label: nextModule ? `Siguiente · Módulo ${nextModule.number}` : "Academia LUFT",
            text: nextModule ? nextModule.title : "Has completado este tramo de la Academia.",
            icon: "workspace_premium",
          }}
        >
          {saveError && <Alert>{saveError}</Alert>}
          <Button variant="white" href={nextModule ? `/app/aprender/${nextModule.slug}` : "/app/aprender"} arrow>
            {nextModule ? `Ir al Módulo ${nextModule.number}` : "Volver al mapa"}
          </Button>
          <Button variant="secondary" href="/app/progreso">
            Ver mis medallas
          </Button>
        </Celebration>
      );
    }

    return (
      <Screen>
        <Header
          back={`/app/aprender/${mod.slug}`}
          title="Esta vez no aprobaste"
          subtitle={`Reto no aprobado · ${correctCount} de ${totalQuestions}`}
        />
        <div className="l-body" style={{ gap: 18 }}>
          <Card className="l-center" style={{ gap: 12 }}>
            <Lufty mood="wink" tone="blue" width={88} />
            <p className="l-muted">
              Respondiste <strong>{correctCount} de {totalQuestions}</strong> bien y necesitas <strong>{PASS_THRESHOLD}</strong>. Repasa las ideas clave y vuelve a intentarlo sin penalización.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, width: "100%" }}>
              <div style={{ padding: 14, borderRadius: 16, background: "var(--l-n-50)" }}>
                <span className="l-overline">ACIERTOS</span>
                <strong style={{ display: "block", fontSize: 24 }}>{correctCount}/{totalQuestions}</strong>
              </div>
              <div style={{ padding: 14, borderRadius: 16, background: "var(--l-blue-50)" }}>
                <span className="l-overline">PARA APROBAR</span>
                <strong style={{ display: "block", fontSize: 24, color: "var(--l-blue-500)" }}>{PASS_THRESHOLD}/{totalQuestions}</strong>
              </div>
            </div>
          </Card>

          {missedLessonRefs.length > 0 && (
            <Card>
              <span className="l-overline">LO QUE TE FALTÓ · REPASA</span>
              <div className="l-list" style={{ margin: "0 -20px" }}>
                {missedLessonRefs.map((ref) => {
                  const found = mod.lessons.find((l) => l.id === ref);
                  return (
                    <Link key={ref} href={`/app/aprender/${mod.slug}/${ref}`}>
                      <span className="l-icon-box sm amber"><Icon name="school" size={16} /></span>
                      <span className="l-grow">
                        <strong>Repasa · Lección {ref}</strong>
                        <small>{found?.title ?? "Revisar concepto"}</small>
                      </span>
                      <Icon name="chevron_right" size={18} />
                    </Link>
                  );
                })}
              </div>
            </Card>
          )}

          <Button onClick={retryQuiz} arrow>Intentar el reto de nuevo</Button>
          <Button variant="secondary" href={`/app/aprender/${mod.slug}`}>Volver al módulo</Button>
        </div>
      </Screen>
    );
  }

  // P10 · Minijuego final del módulo
  if (step === mod.quiz.length) {
    return (
      <div className="ac-quiz-screen">
        <div className="ac-quiz-topbar">
          <Link href={`/app/aprender/${mod.slug}`} className="ac-close-btn" aria-label="Salir del reto">
            <Icon name="close" size={20} />
          </Link>
          <div className="ac-seg-bar dense" role="progressbar" aria-valuenow={totalQuestions} aria-valuemin={1} aria-valuemax={totalQuestions}>
            {Array.from({ length: totalQuestions }).map((_, i) => (
              <span key={i} className="ac-seg done" />
            ))}
          </div>
        </div>
        <div className="ac-quiz-body">
          {saving ? (
            <Card className="l-center" style={{ padding: 32, marginTop: 40 }}>
              <Lufty mood="happy" tone="blue" width={72} motion="hop" />
              <strong>Calculando tu resultado…</strong>
            </Card>
          ) : (
            <FinalModuleGame
              moduleNumber={mod.number}
              title={mod.p10.title}
              description={mod.p10.description}
              onComplete={(ok) => void finishQuiz(ok)}
            />
          )}
        </div>
      </div>
    );
  }

  // P1 a P9 · Preguntas de selección (Figma: Learning / Quiz Question)
  const q = mod.quiz[step];
  const isCorrect = picked === q.correct;

  return (
    <div className="ac-quiz-screen">
      <div className="ac-quiz-topbar">
        <Link href={`/app/aprender/${mod.slug}`} className="ac-close-btn" aria-label="Salir del reto">
          <Icon name="close" size={20} />
        </Link>
        <div className="ac-seg-bar dense" role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={totalQuestions}>
          {Array.from({ length: totalQuestions }).map((_, i) => (
            <span key={i} className={`ac-seg ${i <= step ? "done" : ""}`} />
          ))}
        </div>
      </div>

      <div className="ac-quiz-body">
        <div className="ac-q-head">
          <span className="ac-q-overline">
            RETO FINAL · {step + 1} DE {totalQuestions}
          </span>
          <h2 className="ac-q-title">{q.prompt}</h2>
        </div>

        <div className="ac-opt-list">
          {q.options.map((opt, idx) => {
            const isSel = picked === idx;
            const showRight = answered && idx === q.correct;
            const showWrong = answered && isSel && idx !== q.correct;
            const cls = showRight ? "correct" : showWrong ? "wrong" : isSel ? "selected" : "";
            return (
              <button
                key={idx}
                type="button"
                className={`ac-opt-card ${cls}`}
                disabled={answered}
                onClick={() => setPicked(idx)}
              >
                <span className="ac-opt-badge">
                  {showRight ? (
                    <Icon name="check" size={16} />
                  ) : showWrong ? (
                    <Icon name="close" size={16} />
                  ) : (
                    String.fromCharCode(65 + idx)
                  )}
                </span>
                <span className="l-grow">{opt}</span>
              </button>
            );
          })}
        </div>

        {!answered ? (
          <div style={{ marginTop: "auto", paddingTop: 12 }}>
            <button type="button" className="ac-primary-pill" disabled={picked == null} onClick={checkAnswer}>
              Comprobar respuesta
            </button>
          </div>
        ) : (
          <FeedbackSheet
            kind={isCorrect ? "ok" : "bad"}
            title={isCorrect ? "¡Correcto!" : "Respuesta incorrecta"}
            text={q.explain}
            ctaLabel={step + 1 < mod.quiz.length ? "Continuar" : `Ir al minijuego final`}
            onCta={advanceFromQuestion}
          />
        )}
      </div>
    </div>
  );
}
