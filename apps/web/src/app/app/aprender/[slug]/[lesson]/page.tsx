"use client";

import "@/app/academia.css";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ExerciseRunner } from "@/components/luft/academia/templates";
import { useLuft } from "@/components/luft/shell";
import { Alert, Button, Card, Celebration, Chip, Header, Icon, Lufty, Screen } from "@/components/luft/ui";
import {
  exerciseLabel,
  formatVideoTime,
  getLessonById,
  getLessonPosterUrl,
  getLessonVideoUrl,
  getModuleBySlug,
} from "@/lib/academia";
import { api, errorMessage } from "@/lib/api";

type Phase = "video" | "practice" | "done";
const PLAYBACK_SPEEDS = [1, 1.25, 1.5] as const;
const DEFAULT_VIDEO_SECONDS = 120;

export default function LessonPage() {
  const { slug, lesson: lessonId } = useParams<{ slug: string; lesson: string }>();
  const router = useRouter();
  const { data, reload } = useLuft();
  const mod = getModuleBySlug(slug);
  const decodedLessonId = decodeURIComponent(lessonId);
  const lesson = mod ? getLessonById(mod, decodedLessonId) : null;
  const videoUrl = lesson ? getLessonVideoUrl(lesson.id) : null;
  const posterUrl = lesson ? getLessonPosterUrl(lesson.id) : null;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [phase, setPhase] = useState<Phase>("video");
  const [videoWatched, setVideoWatched] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(DEFAULT_VIDEO_SECONDS);
  const [speedIdx, setSpeedIdx] = useState(0);
  const [exIdx, setExIdx] = useState(0);
  const [firstTryHits, setFirstTryHits] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    setPhase("video");
    setVideoWatched(false);
    setIsPlaying(false);
    setIsBuffering(false);
    setVideoError(false);
    setCurrentTime(0);
    setDuration(DEFAULT_VIDEO_SECONDS);
    setSpeedIdx(0);
    setExIdx(0);
    setFirstTryHits(0);
    setSaveError("");
  }, [decodedLessonId]);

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
  const playbackRate = PLAYBACK_SPEEDS[speedIdx];

  function togglePlay() {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused || el.ended) {
      if (el.ended) el.currentTime = 0;
      el.playbackRate = playbackRate;
      void el.play().catch(() => {
        setIsPlaying(false);
      });
    } else {
      el.pause();
    }
  }

  function cycleSpeed() {
    const nextIdx = (speedIdx + 1) % PLAYBACK_SPEEDS.length;
    const nextRate = PLAYBACK_SPEEDS[nextIdx];
    setSpeedIdx(nextIdx);
    if (videoRef.current) {
      videoRef.current.playbackRate = nextRate;
    }
  }

  function handleScrub(nextSeconds: number) {
    setCurrentTime(nextSeconds);
    if (videoRef.current && Number.isFinite(nextSeconds)) {
      videoRef.current.currentTime = nextSeconds;
    }
  }

  function handleCompleteVideo() {
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }
    setVideoWatched(true);
  }

  function handleReplayVideo() {
    setVideoWatched(false);
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = 0;
    el.playbackRate = playbackRate;
    void el.play().catch(() => {
      setIsPlaying(false);
    });
  }

  function handleRetryVideo() {
    setVideoError(false);
    setIsBuffering(true);
    const el = videoRef.current;
    if (!el) return;
    el.load();
    el.playbackRate = playbackRate;
    void el.play().catch(() => {
      setIsBuffering(false);
      setIsPlaying(false);
    });
  }

  async function finishLesson(totalHits: number) {
    setSaving(true);
    setSaveError("");
    const scorePct = Math.round((totalHits / Math.max(1, lesson!.exercises.length)) * 100);
    try {
      await api("/luft/learning/complete", {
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
    const effectiveDuration = duration > 0 ? duration : lesson.durationMin * 60;
    const progressPct = Math.min(100, Math.max(0, (currentTime / Math.max(1, effectiveDuration)) * 100));

    return (
      <div className="ac-video-screen">
        <div className="ac-video-glow-violet" aria-hidden="true" />
        <div className="ac-video-glow-blue" aria-hidden="true" />

        <div className="ac-video-inner">
          <div className="ac-video-top">
            <Link href={`/app/aprender/${mod.slug}`} className="ac-video-close" aria-label="Cerrar lección">
              <Icon name="close" size={20} />
            </Link>
            <span style={{ fontSize: 12, fontWeight: 600, color: "#E9EEFF", textAlign: "center" }}>
              Módulo {mod.number} · Lección {lesson.id}
            </span>
            {videoUrl && !videoError ? (
              <button
                type="button"
                className="ac-video-speed-btn"
                onClick={cycleSpeed}
                aria-label={`Velocidad de reproducción ${playbackRate}x`}
              >
                {playbackRate}x
              </button>
            ) : (
              <span style={{ width: 40 }} />
            )}
          </div>

          {videoUrl ? (
            <>
              <div className="ac-video-stage">
                <div className="ac-video-frame">
                  {videoError ? (
                    <div className="ac-video-fallback">
                      <div className="ac-video-card">
                        <span className="ac-tf-tag">MÓDULO {mod.number} · {mod.title}</span>
                        <strong style={{ fontSize: 16, lineHeight: "22px", color: "#111C30" }}>{lesson.title}</strong>
                        <p style={{ fontSize: 13, lineHeight: "19px", color: "#4B5870", margin: 0 }}>{lesson.singleIdea}</p>
                      </div>
                      <p style={{ fontSize: 13, lineHeight: "19px", color: "#E9EEFF", margin: 0 }}>
                        No pudimos cargar el video en este momento. Puedes reintentar o pasar directo a practicar.
                      </p>
                      <button
                        type="button"
                        className="ac-video-speed-btn"
                        onClick={handleRetryVideo}
                        style={{ height: 40, padding: "0 16px" }}
                      >
                        Reintentar video
                      </button>
                    </div>
                  ) : (
                    <>
                      <video
                        key={videoUrl}
                        ref={videoRef}
                        className="ac-video-el"
                        src={videoUrl}
                        poster={posterUrl ?? undefined}
                        preload="metadata"
                        playsInline
                        autoPlay
                        muted={false}
                        aria-label={`Video de la lección ${lesson.id}: ${lesson.title}`}
                        onClick={togglePlay}
                        onLoadedMetadata={(e) => {
                          const d = e.currentTarget.duration;
                          if (Number.isFinite(d) && d > 0) setDuration(d);
                          e.currentTarget.playbackRate = playbackRate;
                        }}
                        onTimeUpdate={(e) => {
                          setCurrentTime(e.currentTarget.currentTime);
                        }}
                        onPlay={() => {
                          setIsPlaying(true);
                          setIsBuffering(false);
                        }}
                        onPause={() => setIsPlaying(false)}
                        onWaiting={() => setIsBuffering(true)}
                        onCanPlay={() => setIsBuffering(false)}
                        onPlaying={() => setIsBuffering(false)}
                        onEnded={() => {
                          setIsPlaying(false);
                          setCurrentTime(duration);
                          setVideoWatched(true);
                        }}
                        onError={() => {
                          setIsPlaying(false);
                          setIsBuffering(false);
                          setVideoError(true);
                        }}
                      />

                      {isBuffering && (
                        <div className="ac-video-buffering" aria-hidden="true">
                          <Icon name="progress_activity" size={36} />
                        </div>
                      )}

                      {!isPlaying && !isBuffering && (
                        <button
                          type="button"
                          className="ac-video-center-play"
                          onClick={togglePlay}
                          aria-label="Reproducir video de la lección"
                        >
                          <span className="ac-video-center-play-circle">
                            <Icon name="play_arrow_fill" size={30} />
                          </span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="ac-video-controls">
                {!videoError && (
                  <div className="ac-video-transport">
                    <button
                      type="button"
                      className="ac-video-icon-btn"
                      onClick={togglePlay}
                      aria-label={isPlaying ? "Pausar video" : "Reproducir video"}
                    >
                      <Icon name={isPlaying ? "pause" : "play_arrow_fill"} size={18} />
                    </button>

                    <div className="ac-video-timeline">
                      <input
                        type="range"
                        className="ac-video-scrubber"
                        aria-label="Avance del video"
                        min={0}
                        max={effectiveDuration}
                        step={0.1}
                        value={Math.min(currentTime, effectiveDuration)}
                        onChange={(e) => handleScrub(Number(e.target.value))}
                        style={{
                          background: `linear-gradient(90deg, #FFFFFF ${progressPct}%, rgba(135, 164, 255, .35) ${progressPct}%)`,
                        }}
                      />
                      <div className="ac-video-times">
                        <span>{formatVideoTime(currentTime)}</span>
                        <span>{formatVideoTime(effectiveDuration)}</span>
                      </div>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  className="ac-primary-pill"
                  style={{ background: "#FFFFFF", color: "#1342D3" }}
                  onClick={handleCompleteVideo}
                >
                  {videoWatched ? "Ver resumen y actividades" : "Terminar video y practicar"}
                  <Icon name="arrow_forward" size={18} />
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="ac-video-scene">
                <div className="ac-video-card">
                  <span className="ac-tf-tag">MÓDULO {mod.number} · {mod.title}</span>
                  <strong style={{ fontSize: 16, lineHeight: "22px", color: "#111C30" }}>{lesson.title}</strong>
                  <p style={{ fontSize: 13, lineHeight: "19px", color: "#4B5870", margin: 0 }}>{lesson.objective}</p>
                </div>
                <Lufty mood="happy" tone="white" width={132} />
                <h1 className="ac-video-caption">{lesson.cardTitle}</h1>
              </div>

              <div className="ac-video-info">
                <div className="ac-video-author">
                  <span className="ac-video-author-avatar">
                    <Lufty mood="happy" tone="blue" width={28} />
                  </span>
                  <div>
                    <strong style={{ display: "block", fontSize: 14 }}>Lufty · Academia LUFT</strong>
                    <span style={{ fontSize: 12, color: "#B8C9FF" }}>Lección {lesson.id}</span>
                  </div>
                </div>
                <p style={{ fontSize: 14, lineHeight: "20px", color: "#FFFFFF", margin: 0 }}>{lesson.singleIdea}</p>
              </div>

              <div className="ac-video-controls">
                <button
                  type="button"
                  className="ac-primary-pill"
                  style={{ background: "#FFFFFF", color: "#1342D3" }}
                  onClick={() => setVideoWatched(true)}
                >
                  {videoWatched ? "Ver resumen y actividades" : "Continuar a practicar"}
                  <Icon name="arrow_forward" size={18} />
                </button>
              </div>
            </>
          )}
        </div>

        {videoWatched && (
          <div className="ac-video-scrim" role="dialog" aria-modal="true" aria-label="Video completado">
            <div className="ac-video-sheet">
              <span className="ac-sheet-handle" aria-hidden="true" />
              <div className="l-row" style={{ gap: 14 }}>
                <span style={{ width: 56, height: 56, borderRadius: 999, background: "#EAFBF2", color: "#159B55", display: "grid", placeItems: "center", flexShrink: 0 }}>
                  <Icon name="check_circle" size={28} />
                </span>
                <div>
                  <strong style={{ display: "block", fontSize: 18, color: "#111C30" }}>¡Video completado!</strong>
                  <span style={{ fontSize: 13, color: "#4B5870" }}>{lesson.cardTitle}</span>
                </div>
              </div>

              <div className="ac-video-sheet-summary">
                <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: ".04em", color: "#4B5870" }}>LO QUE APRENDISTE</span>
                <p style={{ fontSize: 14, lineHeight: "20px", color: "#111C30", margin: 0 }}>{lesson.singleIdea}</p>
                <div className="l-stack" style={{ gap: 6 }}>
                  {lesson.exercises.map((ex, idx) => (
                    <div key={ex.id} className="l-row" style={{ gap: 8, fontSize: 13, color: "#4B5870" }}>
                      <Icon name="check_circle" size={16} />
                      <span>Actividad {idx + 1}: {exerciseLabel(ex)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="l-row between">
                <span style={{ fontSize: 14, color: "#4B5870" }}>{lesson.exercises.length} actividades para practicar</span>
                <Chip tone="violet" icon="diamond_fill">+10 XP</Chip>
              </div>

              <button type="button" className="ac-primary-pill" onClick={() => setPhase("practice")}>
                Empezar las {lesson.exercises.length} actividades
                <Icon name="arrow_forward" size={18} />
              </button>

              <button
                type="button"
                onClick={handleReplayVideo}
                style={{ background: "none", border: "none", color: "#1342D3", fontSize: 14, fontWeight: 600, cursor: "pointer", padding: 4 }}
              >
                Ver el video de nuevo
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  const currentExercise = lesson.exercises[exIdx];
  const totalEx = Math.max(1, lesson.exercises.length);

  return (
    <div className="ac-quiz-screen">
      <div className="ac-quiz-topbar">
        <button
          type="button"
          className="ac-close-btn"
          aria-label="Salir de la práctica"
          onClick={() => (exIdx === 0 ? router.push(`/app/aprender/${mod.slug}`) : setExIdx((i) => i - 1))}
        >
          <Icon name="close" size={20} />
        </button>
        <div className="ac-seg-bar" role="progressbar" aria-valuenow={exIdx + 1} aria-valuemin={1} aria-valuemax={totalEx}>
          {lesson.exercises.map((ex, i) => (
            <span key={ex.id} className={`ac-seg ${i <= exIdx ? "done" : ""}`} />
          ))}
        </div>
      </div>

      <div className="ac-quiz-body">
        {saving ? (
          <Card className="l-center" style={{ padding: 32, marginTop: 40 }}>
            <Lufty mood="happy" tone="blue" width={72} motion="hop" />
            <strong>Guardando tu progreso…</strong>
          </Card>
        ) : (
          <ExerciseRunner
            exercise={currentExercise}
            overline={`LECCIÓN ${lesson.id} · ${exIdx + 1} DE ${totalEx}`}
            onComplete={handleExerciseDone}
          />
        )}
      </div>
    </div>
  );
}
