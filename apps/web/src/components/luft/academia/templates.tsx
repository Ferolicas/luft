"use client";

import "@/app/academia.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon, Lufty } from "@/components/luft/ui";
import type {
  AcademiaExercise,
  FillBlankExercise,
  GuessWordExercise,
  MemoryExercise,
  QuestionExercise,
  RapidRoundExercise,
  StoryChatExercise,
  TrueFalseExercise,
  WordSearchExercise,
} from "@/lib/academia";

export function ExerciseRunner({
  exercise,
  overline,
  onComplete,
}: {
  exercise: AcademiaExercise;
  overline?: string;
  onComplete: (firstTryCorrect: boolean) => void;
}) {
  switch (exercise.type) {
    case "question":
      return <QuestionView key={exercise.id} ex={exercise} overline={overline} onComplete={onComplete} />;
    case "fill_blank":
      return <FillBlankView key={exercise.id} ex={exercise} overline={overline} onComplete={onComplete} />;
    case "true_false":
      return <TrueFalseView key={exercise.id} ex={exercise} overline={overline} onComplete={onComplete} />;
    case "rapid_round":
      return <RapidRoundView key={exercise.id} ex={exercise} overline={overline} onComplete={onComplete} />;
    case "story_chat":
      return <StoryChatView key={exercise.id} ex={exercise} overline={overline} onComplete={onComplete} />;
    case "memory":
      return <MemoryView key={exercise.id} ex={exercise} overline={overline} onComplete={onComplete} />;
    case "word_search":
      return <WordSearchView key={exercise.id} ex={exercise} overline={overline} onComplete={onComplete} />;
    case "guess_word":
      return <GuessWordView key={exercise.id} ex={exercise} overline={overline} onComplete={onComplete} />;
  }
}

/* ───────── Shared Feedback Sheet (Figma: Feedback Sheet) ───────── */
export function FeedbackSheet({
  kind,
  title,
  text,
  ctaLabel,
  onCta,
}: {
  kind: "ok" | "bad";
  title: string;
  text: string;
  ctaLabel: string;
  onCta: () => void;
}) {
  return (
    <div className={`ac-sheet ${kind}`} role="status">
      <div className="ac-sheet-head">
        <span className="ac-sheet-icon">
          <Icon name={kind === "ok" ? "check" : "close"} size={18} />
        </span>
        <strong className="ac-sheet-title">{title}</strong>
      </div>
      <p className="ac-sheet-text">{text}</p>
      <button
        type="button"
        className={`ac-primary-pill ${kind === "bad" ? "danger" : ""}`}
        onClick={onCta}
      >
        {ctaLabel}
        {kind === "ok" && <Icon name="arrow_forward" size={18} />}
      </button>
    </div>
  );
}

/* ───────── Plantilla 0 · Pregunta de 3 opciones (Learning / Quiz Question) ───────── */
function QuestionView({
  ex,
  overline,
  onComplete,
}: {
  ex: QuestionExercise;
  overline?: string;
  onComplete: (ok: boolean) => void;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const [status, setStatus] = useState<"idle" | "ok" | "bad">("idle");
  const [hadWrong, setHadWrong] = useState(false);

  function verify() {
    if (picked == null) return;
    if (picked === ex.correct) {
      setStatus("ok");
    } else {
      setHadWrong(true);
      setStatus("bad");
    }
  }

  return (
    <>
      <div className="ac-q-head">
        <span className="ac-q-overline">{overline || "PREGUNTA"}</span>
        <h2 className="ac-q-title">{ex.prompt}</h2>
      </div>

      <div className="ac-opt-list">
        {ex.options.map((opt, idx) => {
          const isSel = picked === idx;
          const cls =
            status === "ok" && isSel
              ? "correct"
              : status === "bad" && isSel
                ? "wrong"
                : isSel
                  ? "selected"
                  : "";
          return (
            <button
              key={idx}
              type="button"
              className={`ac-opt-card ${cls}`}
              disabled={status === "ok"}
              onClick={() => {
                setPicked(idx);
                if (status === "bad") setStatus("idle");
              }}
            >
              <span className="ac-opt-badge">
                {cls === "correct" ? (
                  <Icon name="check" size={16} />
                ) : cls === "wrong" ? (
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

      {status === "idle" && (
        <div style={{ marginTop: "auto", paddingTop: 12 }}>
          <button type="button" className="ac-primary-pill" disabled={picked == null} onClick={verify}>
            Comprobar
          </button>
        </div>
      )}

      {status === "ok" && (
        <FeedbackSheet
          kind="ok"
          title="¡Correcto!"
          text={ex.explain}
          ctaLabel="Continuar"
          onCta={() => onComplete(!hadWrong)}
        />
      )}

      {status === "bad" && (
        <FeedbackSheet
          kind="bad"
          title="Intenta otra vez"
          text="Sin penalización: elige otra opción y vuelve a comprobar."
          ctaLabel="Volver a intentar"
          onCta={() => {
            setPicked(null);
            setStatus("idle");
          }}
        />
      )}
    </>
  );
}

/* ───────── Plantilla 1 · Completa la frase (Quiz / Fill in the Blank) ───────── */
function FillBlankView({
  ex,
  overline,
  onComplete,
}: {
  ex: FillBlankExercise;
  overline?: string;
  onComplete: (ok: boolean) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "ok" | "bad">("idle");
  const [hadWrong, setHadWrong] = useState(false);

  const parts = ex.sentence.split(/_{2,}/);
  const normalizedAns = ex.answer.trim().toLowerCase();

  function check() {
    if (!selected) return;
    if (selected.trim().toLowerCase() === normalizedAns) {
      setStatus("ok");
    } else {
      setHadWrong(true);
      setStatus("bad");
    }
  }

  return (
    <>
      <div className="ac-q-head">
        <span className="ac-q-overline">{overline || "COMPLETA LA FRASE"}</span>
        <h2 className="ac-q-title">{ex.screenText || "Completa la frase"}</h2>
      </div>

      <div className="ac-sentence-card">
        <p className="ac-sentence">
          {parts[0]}
          <span
            className={`ac-word-slot ${
              status === "ok" ? "ok" : status === "bad" ? "bad" : !selected ? "empty" : ""
            }`}
          >
            {selected ?? "___"}
          </span>
          {parts.slice(1).join(" ")}
        </p>
      </div>

      <p className="ac-word-bank-label">Toca una palabra para completar</p>

      <div className="ac-word-bank" role="group" aria-label="Banco de palabras">
        {ex.bank.map((word) => (
          <button
            key={word}
            type="button"
            className="ac-word-chip"
            aria-pressed={selected === word}
            disabled={status === "ok"}
            onClick={() => {
              setSelected(word);
              if (status === "bad") setStatus("idle");
            }}
          >
            {word}
          </button>
        ))}
      </div>

      {status === "idle" && (
        <div style={{ marginTop: "auto", paddingTop: 12 }}>
          <button type="button" className="ac-primary-pill" disabled={!selected} onClick={check}>
            Comprobar
          </button>
        </div>
      )}

      {status === "ok" && (
        <FeedbackSheet
          kind="ok"
          title="¡Correcto!"
          text={ex.explain}
          ctaLabel="Continuar"
          onCta={() => onComplete(!hadWrong)}
        />
      )}

      {status === "bad" && (
        <FeedbackSheet
          kind="bad"
          title="No es esa palabra"
          text={ex.wrongHint || "Prueba con otra palabra del banco."}
          ctaLabel="Intentar de nuevo"
          onCta={() => {
            setSelected(null);
            setStatus("idle");
          }}
        />
      )}
    </>
  );
}

/* ───────── Plantilla 2 · Verdadero o falso (Quiz / True or False) ───────── */
function TrueFalseView({
  ex,
  overline,
  onComplete,
}: {
  ex: TrueFalseExercise;
  overline?: string;
  onComplete: (ok: boolean) => void;
}) {
  const [picked, setPicked] = useState<boolean | null>(null);
  const [status, setStatus] = useState<"idle" | "ok" | "bad">("idle");
  const [hadWrong, setHadWrong] = useState(false);
  const [dragX, setDragX] = useState(0);
  const startXRef = useRef<number | null>(null);

  function choose(val: boolean) {
    if (status === "ok") return;
    setDragX(0);
    setPicked(val);
    if (val === ex.answer) {
      setStatus("ok");
    } else {
      setHadWrong(true);
      setStatus("bad");
    }
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (status !== "idle") return;
    startXRef.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (startXRef.current == null || status !== "idle") return;
    setDragX(Math.max(-110, Math.min(110, e.clientX - startXRef.current)));
  }

  function onPointerUp() {
    if (startXRef.current == null) return;
    startXRef.current = null;
    if (dragX > 55) choose(true);
    else if (dragX < -55) choose(false);
    else setDragX(0);
  }

  const cardTiltClass =
    status !== "idle" && picked === true
      ? "tilted-true"
      : status !== "idle" && picked === false
        ? "tilted-false"
        : "";

  const dragStyle =
    status === "idle" && dragX !== 0
      ? {
          transform: `translateX(${dragX}px) rotate(${(dragX / 12).toFixed(1)}deg)`,
          borderColor: dragX > 25 ? "#159B55" : dragX < -25 ? "#DC4141" : "transparent",
          transition: "none",
        }
      : undefined;

  return (
    <>
      <div className="ac-q-head">
        <span className="ac-q-overline">{overline || "VERDADERO O FALSO"}</span>
        <h2 className="ac-q-title">{ex.screenText || "¿Verdadero o falso?"}</h2>
      </div>

      <div className="ac-tf-stage">
        <div className="ac-tf-back-1" aria-hidden="true" />
        <div className="ac-tf-back-2" aria-hidden="true" />
        <div
          className={`ac-tf-card ${cardTiltClass}`}
          style={dragStyle}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {status !== "idle" && picked === true && (
            <span className="ac-tf-stamp true">VERDADERO</span>
          )}
          {status !== "idle" && picked === false && (
            <span className="ac-tf-stamp false">FALSO</span>
          )}
          <span className="ac-tf-tag">AFIRMACIÓN</span>
          <p className="ac-tf-statement">{ex.statement}</p>
          <Lufty mood={status === "ok" ? "happy" : status === "bad" ? "wink" : "happy"} tone="blue" width={88} />
          <p className="ac-tf-hint">Desliza o toca un botón</p>
        </div>
      </div>

      {status === "idle" && (
        <div className="ac-tf-actions">
          <button type="button" className="ac-tf-action" onClick={() => choose(false)}>
            <span className="ac-tf-circle false">
              <Icon name="close" size={32} />
            </span>
            <span className="ac-tf-action-label">Falso</span>
          </button>
          <button type="button" className="ac-tf-action" onClick={() => choose(true)}>
            <span className="ac-tf-circle true">
              <Icon name="check" size={32} />
            </span>
            <span className="ac-tf-action-label">Verdadero</span>
          </button>
        </div>
      )}

      {status === "ok" && (
        <FeedbackSheet
          kind="ok"
          title="¡Correcto!"
          text={ex.explain}
          ctaLabel="Continuar"
          onCta={() => onComplete(!hadWrong)}
        />
      )}

      {status === "bad" && (
        <FeedbackSheet
          kind="bad"
          title="No exactamente"
          text={ex.wrongHint || "Piénsalo de nuevo e intenta otra vez."}
          ctaLabel="Intentar de nuevo"
          onCta={() => {
            setPicked(null);
            setStatus("idle");
          }}
        />
      )}
    </>
  );
}

/* ───────── Plantilla 3 · Ronda rápida (Game / Speed Round) ───────── */
function RapidRoundView({
  ex,
  overline,
  onComplete,
}: {
  ex: RapidRoundExercise;
  overline?: string;
  onComplete: (ok: boolean) => void;
}) {
  const [extended, setExtended] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [idx, setIdx] = useState(0);
  const [points, setPoints] = useState(0);
  const [wrongMsg, setWrongMsg] = useState("");
  const [hadWrong, setHadWrong] = useState(false);
  const [done, setDone] = useState(false);
  const [timedOut, setTimedOut] = useState(false);

  const totalSecs = extended ? 120 : 60;

  useEffect(() => {
    if (done || timedOut) return;
    const t = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setTimedOut(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [done, timedOut]);

  function toggleExtended() {
    if (extended) return;
    setExtended(true);
    setSecondsLeft((s) => s + 60);
  }

  function reset() {
    setIdx(0);
    setPoints(0);
    setWrongMsg("");
    setTimedOut(false);
    setSecondsLeft(extended ? 120 : 60);
  }

  function answer(val: boolean) {
    const item = ex.items[idx];
    if (!item) return;
    if (val === item.answer) {
      setWrongMsg("");
      setPoints((p) => p + 20);
      if (idx + 1 >= ex.items.length) setDone(true);
      else setIdx((i) => i + 1);
    } else {
      setHadWrong(true);
      setWrongMsg(ex.wrongHint || "Revisa esta afirmación e inténtalo de nuevo.");
    }
  }

  const radius = 58;
  const circ = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(1, secondsLeft / totalSecs));
  const mm = Math.floor(secondsLeft / 60);
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const current = ex.items[idx];

  return (
    <>
      <div className="ac-q-head">
        <span className="ac-q-overline">{overline || `RONDA RÁPIDA · ${totalSecs} SEGUNDOS`}</span>
        <h2 className="ac-q-title">{ex.fixedQuestion || "Responde antes de que se acabe el tiempo"}</h2>
      </div>

      <div className="ac-speed-ring-wrap" aria-label={`Tiempo restante ${mm}:${ss}`}>
        <svg width="132" height="132" viewBox="0 0 132 132">
          <circle cx="66" cy="66" r={radius} fill="none" stroke="#E5EAF2" strokeWidth="10" />
          <circle
            cx="66"
            cy="66"
            r={radius}
            fill="none"
            stroke={secondsLeft <= 10 ? "#DC4141" : "#F4BD45"}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={circ * (1 - pct)}
            style={{ transition: "stroke-dashoffset .4s linear" }}
          />
        </svg>
        <div className="ac-speed-ring-text">
          <strong>{mm}:{ss}</strong>
          <span>segundos</span>
        </div>
      </div>

      <div className="ac-stat-pills">
        <span className="ac-stat-pill">
          <Icon name="diamond_fill" size={16} />
          {points} pts
        </span>
        {!extended && !done ? (
          <button type="button" className="ac-stat-pill btn" onClick={toggleExtended}>
            <Icon name="local_fire_department_fill" size={16} />
            + Tiempo extendido (×2)
          </button>
        ) : (
          <span className="ac-stat-pill">
            <Icon name="local_fire_department_fill" size={16} />
            {Math.min(idx + 1, ex.items.length)} de {ex.items.length}
          </span>
        )}
      </div>

      {timedOut ? (
        <FeedbackSheet
          kind="bad"
          title="Se acabó el tiempo"
          text="Sin penalización: puedes intentarlo de nuevo o activar tiempo extendido."
          ctaLabel="Intentar de nuevo"
          onCta={reset}
        />
      ) : done ? (
        <FeedbackSheet
          kind="ok"
          title="¡Ronda completada!"
          text={ex.explain}
          ctaLabel="Continuar"
          onCta={() => onComplete(!hadWrong)}
        />
      ) : (
        <>
          <div className="ac-speed-card">
            <span className="ac-speed-card-label">PREGUNTA {idx + 1} DE {ex.items.length}</span>
            <p className="ac-speed-card-q">{current?.text}</p>
          </div>
          <div className="ac-speed-btns">
            <button type="button" className="ac-speed-btn" onClick={() => answer(true)}>Sí</button>
            <button type="button" className="ac-speed-btn" onClick={() => answer(false)}>No</button>
          </div>
          {wrongMsg && (
            <div className="ac-story-conseq bad">
              <Icon name="close" size={16} />
              <span>{wrongMsg}</span>
            </div>
          )}
        </>
      )}
    </>
  );
}

/* ───────── Plantilla 4 · Historia interactiva (Game / Story — Choose Your Path) ───────── */
function StoryChatView({
  ex,
  overline,
  onComplete,
}: {
  ex: StoryChatExercise;
  overline?: string;
  onComplete: (ok: boolean) => void;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const [status, setStatus] = useState<"idle" | "ok" | "bad">("idle");
  const [hadWrong, setHadWrong] = useState(false);

  function choose(idx: number) {
    if (status === "ok") return;
    setPicked(idx);
    if (idx === ex.correct) {
      setStatus("ok");
    } else {
      setHadWrong(true);
      setStatus("bad");
    }
  }

  return (
    <>
      <div className="ac-q-head">
        <span className="ac-q-overline">{overline || "HISTORIA INTERACTIVA"}</span>
        <h2 className="ac-q-title">{ex.screenText || "¿Qué haces primero?"}</h2>
      </div>

      <div className="ac-story-chat">
        <div className="ac-story-msg">
          <span className="ac-story-avatar">
            <Lufty mood={status === "ok" ? "happy" : "wink"} tone="blue" width={26} />
          </span>
          <div className="ac-story-bubble">{ex.luftyMessage}</div>
        </div>

        <div className="ac-story-choices">
          {ex.options.map((opt, idx) => {
            const isSel = picked === idx;
            const cls =
              status === "ok" && isSel
                ? "primary"
                : status === "bad" && isSel
                  ? "wrong"
                  : idx === 0 && picked == null
                    ? "primary"
                    : "";
            return (
              <button
                key={idx}
                type="button"
                className={`ac-story-choice ${cls}`}
                disabled={status === "ok"}
                onClick={() => choose(idx)}
              >
                {opt}
              </button>
            );
          })}
        </div>

        {status === "bad" && (
          <div className="ac-story-conseq bad">
            <Icon name="close" size={16} />
            <span>{ex.wrongHint || "Prueba otra decisión para ver qué pasa."}</span>
          </div>
        )}
      </div>

      {status === "ok" && (
        <FeedbackSheet
          kind="ok"
          title="¡Buena decisión!"
          text={ex.explain}
          ctaLabel="Continuar"
          onCta={() => onComplete(!hadWrong)}
        />
      )}
    </>
  );
}

/* ───────── Plantilla 5 · Memoria (Game / Memory Match) ───────── */
interface MemCard { uid: string; pairId: number; text: string; kind: "term" | "def" }

function deterministicShuffle<T>(arr: T[], seed: string): T[] {
  const out = [...arr];
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (i + 1), 16777619);
    const j = Math.abs(h) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function MemoryView({
  ex,
  overline,
  onComplete,
}: {
  ex: MemoryExercise;
  overline?: string;
  onComplete: (ok: boolean) => void;
}) {
  const cards = useMemo<MemCard[]>(() => {
    const raw: MemCard[] = [];
    ex.pairs.slice(0, 6).forEach((p, idx) => {
      raw.push({ uid: `t-${idx}`, pairId: idx, text: p.term, kind: "term" });
      raw.push({ uid: `d-${idx}`, pairId: idx, text: p.definition, kind: "def" });
    });
    return deterministicShuffle(raw, ex.id);
  }, [ex]);

  const [openIds, setOpenIds] = useState<string[]>([]);
  const [matchedPairs, setMatchedPairs] = useState<Set<number>>(new Set());
  const [moves, setMoves] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [mismatch, setMismatch] = useState(false);

  const totalPairs = Math.min(6, ex.pairs.length);
  const completed = matchedPairs.size >= totalPairs;

  useEffect(() => {
    if (completed) return;
    const t = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [completed]);

  function flip(card: MemCard) {
    if (completed || matchedPairs.has(card.pairId) || openIds.includes(card.uid) || openIds.length >= 2) return;
    const next = [...openIds, card.uid];
    setOpenIds(next);
    setMismatch(false);
    if (next.length === 2) {
      setMoves((m) => m + 1);
      const first = cards.find((c) => c.uid === next[0])!;
      if (first.pairId === card.pairId && first.kind !== card.kind) {
        const updated = new Set(matchedPairs);
        updated.add(card.pairId);
        setMatchedPairs(updated);
        setOpenIds([]);
      } else {
        setMismatch(true);
        window.setTimeout(() => {
          setOpenIds([]);
          setMismatch(false);
        }, 900);
      }
    }
  }

  const timeLabel = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;

  return (
    <>
      <div className="ac-q-head">
        <span className="ac-q-overline">{overline || "JUEGO DE MEMORIA"}</span>
        <h2 className="ac-q-title">{ex.screenText || "Encuentra las parejas"}</h2>
      </div>

      <div className="ac-stat-pills">
        <span className="ac-stat-pill">
          <Icon name="schedule" size={16} />
          {timeLabel}
        </span>
        <span className="ac-stat-pill">
          <Icon name="sync" size={16} />
          {moves} movimientos
        </span>
        <span className="ac-stat-pill">
          <Icon name="check_circle" size={16} />
          {matchedPairs.size} de {totalPairs}
        </span>
      </div>

      <div className="ac-mem-grid">
        {cards.map((card) => {
          const isMatched = matchedPairs.has(card.pairId);
          const isOpen = isMatched || openIds.includes(card.uid);
          return (
            <button
              key={card.uid}
              type="button"
              className={`ac-mem-card ${isMatched ? "matched" : isOpen ? "open" : ""}`}
              onClick={() => flip(card)}
            >
              {isOpen ? (
                <>
                  <span>{card.text}</span>
                  {isMatched && <Icon name="check_circle" size={16} />}
                </>
              ) : (
                <Lufty mood="happy" tone="white" width={40} />
              )}
            </button>
          );
        })}
      </div>

      {mismatch && (
        <p className="ac-word-bank-label">
          {ex.wrongHint || "Esas cartas no son pareja: se voltean en 1 s."}
        </p>
      )}

      {completed && (
        <FeedbackSheet
          kind="ok"
          title="¡Todas las parejas encontradas!"
          text={ex.explain}
          ctaLabel="Continuar"
          onCta={() => onComplete(true)}
        />
      )}
    </>
  );
}

/* ───────── Plantilla 6 · Sopa de letras (Game / Word Search) ───────── */
function buildWordGrid(words: string[], seed: string): { grid: string[][]; placements: Record<string, string[]> } {
  const N = 8;
  const grid: string[][] = Array.from({ length: N }, () => Array.from({ length: N }, () => ""));
  const placements: Record<string, string[]> = {};
  const cleanWords = words.map((w) => w.toUpperCase().slice(0, N));

  cleanWords.forEach((word, wIdx) => {
    let placed = false;
    const verticalFirst = wIdx % 2 === 1;
    const dirs = verticalFirst ? [[1, 0], [0, 1]] : [[0, 1], [1, 0]];
    for (const [dr, dc] of dirs) {
      if (placed) break;
      for (let startOffset = 0; startOffset < N * N && !placed; startOffset++) {
        const idx = (startOffset + wIdx * 13) % (N * N);
        const r = Math.floor(idx / N);
        const c = idx % N;
        if (r + dr * (word.length - 1) >= N || c + dc * (word.length - 1) >= N) continue;
        let ok = true;
        for (let k = 0; k < word.length; k++) {
          const ch = grid[r + dr * k][c + dc * k];
          if (ch !== "" && ch !== word[k]) {
            ok = false;
            break;
          }
        }
        if (ok) {
          const coords: string[] = [];
          for (let k = 0; k < word.length; k++) {
            const rr = r + dr * k;
            const cc = c + dc * k;
            grid[rr][cc] = word[k];
            coords.push(`${rr},${cc}`);
          }
          placements[word] = coords;
          placed = true;
        }
      }
    }
  });

  const ALPHA = "ABCDEFGHILMNOPRSTUVZ";
  let h = 1315423911;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 2654435761);
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (!grid[r][c]) {
        h = Math.imul(h ^ (r * 31 + c * 17 + 7), 2654435761);
        grid[r][c] = ALPHA[Math.abs(h) % ALPHA.length];
      }
    }
  }
  return { grid, placements };
}

function WordSearchView({
  ex,
  overline,
  onComplete,
}: {
  ex: WordSearchExercise;
  overline?: string;
  onComplete: (ok: boolean) => void;
}) {
  const targetWords = useMemo(() => ex.words.map((w) => w.toUpperCase().slice(0, 8)), [ex.words]);
  const { grid } = useMemo(() => buildWordGrid(targetWords, ex.id), [targetWords, ex.id]);
  const [startCell, setStartCell] = useState<[number, number] | null>(null);
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [foundCells, setFoundCells] = useState<Set<string>>(new Set());
  const [hintMsg, setHintMsg] = useState("");

  const completed = foundWords.length >= targetWords.length;

  function tapCell(r: number, c: number) {
    if (completed) return;
    if (!startCell) {
      setStartCell([r, c]);
      setHintMsg("");
      return;
    }
    const [r0, c0] = startCell;
    setStartCell(null);
    if (r0 !== r && c0 !== c) {
      setHintMsg(ex.wrongHint || "Toca la primera y última letra en la misma fila o columna.");
      return;
    }
    const coords: string[] = [];
    let word = "";
    const dr = r === r0 ? 0 : r > r0 ? 1 : -1;
    const dc = c === c0 ? 0 : c > c0 ? 1 : -1;
    const steps = Math.max(Math.abs(r - r0), Math.abs(c - c0));
    for (let k = 0; k <= steps; k++) {
      const rr = r0 + dr * k;
      const cc = c0 + dc * k;
      coords.push(`${rr},${cc}`);
      word += grid[rr][cc];
    }
    const reversed = word.split("").reverse().join("");
    const match = targetWords.find((w) => !foundWords.includes(w) && (w === word || w === reversed));
    if (match) {
      setFoundWords((prev) => [...prev, match]);
      setFoundCells((prev) => {
        const next = new Set(prev);
        coords.forEach((k) => next.add(k));
        return next;
      });
      setHintMsg("");
    } else {
      setHintMsg(ex.wrongHint || "Esa combinación no es una de las palabras. Intenta otra vez.");
    }
  }

  return (
    <>
      <div className="ac-q-head">
        <span className="ac-q-overline">{overline || "SOPA DE LETRAS"}</span>
        <h2 className="ac-q-title">{ex.screenText || `Encuentra ${targetWords.length} palabras`}</h2>
      </div>

      <div className="ac-ws-board">
        <div className="ac-ws-grid" role="grid" aria-label="Sopa de letras">
          {grid.map((row, r) =>
            row.map((ch, c) => {
              const key = `${r},${c}`;
              const isSel = startCell?.[0] === r && startCell?.[1] === c;
              const isFound = foundCells.has(key);
              return (
                <button
                  key={key}
                  type="button"
                  className={`ac-ws-cell ${isSel ? "sel" : isFound ? "found" : ""}`}
                  onClick={() => tapCell(r, c)}
                >
                  {ch}
                </button>
              );
            }),
          )}
        </div>
      </div>

      <div className="ac-ws-words">
        {targetWords.map((w) => {
          const ok = foundWords.includes(w);
          return (
            <span key={w} className={`ac-ws-word ${ok ? "found" : ""}`}>
              {ok && <Icon name="check_circle" size={14} />}
              {w}
            </span>
          );
        })}
      </div>

      <span className="ac-ws-progress">
        {foundWords.length} de {targetWords.length} encontradas · toca primera y última letra
      </span>

      {hintMsg && <p className="ac-word-bank-label" style={{ color: "#A92323" }}>{hintMsg}</p>}

      {completed && (
        <FeedbackSheet
          kind="ok"
          title="¡Todas encontradas!"
          text={ex.explain}
          ctaLabel="Continuar"
          onCta={() => onComplete(true)}
        />
      )}
    </>
  );
}

/* ───────── Plantilla 7 · Adivina la palabra (Game / Guess the Word) ───────── */
const KB_ROWS = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L", "Ñ"],
  ["Z", "X", "C", "V", "B", "N", "M"],
];

function GuessWordView({
  ex,
  overline,
  onComplete,
}: {
  ex: GuessWordExercise;
  overline?: string;
  onComplete: (ok: boolean) => void;
}) {
  const target = ex.word.toUpperCase();
  const [guessed, setGuessed] = useState<string[]>([]);

  const guessedSet = useMemo(() => new Set(guessed), [guessed]);
  const misses = guessed.filter((ch) => !target.includes(ch));
  const solved = target.split("").every((ch) => guessedSet.has(ch));

  function press(ch: string) {
    if (solved || guessedSet.has(ch)) return;
    setGuessed((prev) => [...prev, ch]);
  }

  return (
    <>
      <div className="ac-q-head">
        <span className="ac-q-overline">{overline || "ADIVINA LA PALABRA"}</span>
        <h2 className="ac-q-title">{ex.screenText || "Descubre la palabra clave"}</h2>
      </div>

      <div className="ac-gw-slots" aria-label="Casillas de la palabra">
        {target.split("").map((ch, idx) => {
          const shown = guessedSet.has(ch);
          return (
            <span key={idx} className={`ac-gw-slot ${solved ? "ok" : shown ? "filled" : ""}`}>
              {shown ? ch : ""}
            </span>
          );
        })}
      </div>

      {misses.length > 0 && !solved && (
        <div className="ac-gw-misses">
          <span>Intentos fallidos</span>
          {misses.map((m) => (
            <span key={m} className="ac-gw-miss-chip">{m}</span>
          ))}
        </div>
      )}

      <div className="ac-gw-hint">
        <Lufty mood={solved ? "happy" : "wink"} tone="blue" width={44} />
        <span><strong>Pista:</strong> {ex.hint}</span>
      </div>

      {!solved ? (
        <div className="ac-kb-rows" role="group" aria-label="Teclado" style={{ marginTop: "auto" }}>
          {KB_ROWS.map((row, rIdx) => (
            <div key={rIdx} className="ac-kb-row">
              {row.map((ch) => {
                const used = guessedSet.has(ch);
                const ok = used && target.includes(ch);
                return (
                  <button
                    key={ch}
                    type="button"
                    disabled={used}
                    className={`ac-kb-key ${used ? (ok ? "hit" : "miss") : ""}`}
                    onClick={() => press(ch)}
                  >
                    {ch}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      ) : (
        <FeedbackSheet
          kind="ok"
          title={`¡Palabra descubierta: ${target}!`}
          text={ex.explain}
          ctaLabel="Continuar"
          onCta={() => onComplete(true)}
        />
      )}
    </>
  );
}
