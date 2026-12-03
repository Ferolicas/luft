"use client";

import "@/app/academia.css";
import { useEffect, useMemo, useState } from "react";
import { Button, Card, Chip, Icon, Lufty } from "@/components/luft/ui";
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
  onComplete,
}: {
  exercise: AcademiaExercise;
  onComplete: (firstTryCorrect: boolean) => void;
}) {
  switch (exercise.type) {
    case "question":
      return <QuestionView key={exercise.id} ex={exercise} onComplete={onComplete} />;
    case "fill_blank":
      return <FillBlankView key={exercise.id} ex={exercise} onComplete={onComplete} />;
    case "true_false":
      return <TrueFalseView key={exercise.id} ex={exercise} onComplete={onComplete} />;
    case "rapid_round":
      return <RapidRoundView key={exercise.id} ex={exercise} onComplete={onComplete} />;
    case "story_chat":
      return <StoryChatView key={exercise.id} ex={exercise} onComplete={onComplete} />;
    case "memory":
      return <MemoryView key={exercise.id} ex={exercise} onComplete={onComplete} />;
    case "word_search":
      return <WordSearchView key={exercise.id} ex={exercise} onComplete={onComplete} />;
    case "guess_word":
      return <GuessWordView key={exercise.id} ex={exercise} onComplete={onComplete} />;
  }
}

/* ───────── Pregunta de 3 opciones ───────── */
function QuestionView({ ex, onComplete }: { ex: QuestionExercise; onComplete: (ok: boolean) => void }) {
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
    <div className="l-stack" style={{ gap: 16 }}>
      <h2 style={{ fontSize: 20, lineHeight: "26px", fontWeight: 700 }}>{ex.prompt}</h2>
      <div className="l-stack" style={{ gap: 10 }}>
        {ex.options.map((opt, idx) => {
          const isSel = picked === idx;
          const border =
            status === "ok" && isSel
              ? "var(--l-green-400)"
              : status === "bad" && isSel
                ? "var(--l-red-500)"
                : isSel
                  ? "var(--l-blue-500)"
                  : "var(--l-n-200)";
          const bg =
            status === "ok" && isSel
              ? "var(--l-green-50)"
              : status === "bad" && isSel
                ? "var(--l-red-50)"
                : isSel
                  ? "var(--l-blue-50)"
                  : "#fff";
          return (
            <button
              key={idx}
              type="button"
              disabled={status === "ok"}
              onClick={() => {
                setPicked(idx);
                if (status === "bad") setStatus("idle");
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "14px 16px",
                borderRadius: 16,
                border: `1.5px solid ${border}`,
                background: bg,
                textAlign: "left",
                fontSize: 15,
                lineHeight: "21px",
                fontWeight: isSel ? 600 : 400,
              }}
            >
              <span className="l-icon-box sm" style={{ borderRadius: 999 }}>
                {String.fromCharCode(65 + idx)}
              </span>
              <span className="l-grow">{opt}</span>
            </button>
          );
        })}
      </div>

      {status === "ok" && (
        <div className="ac-feedback ok">
          <strong style={{ color: "var(--l-green-500)" }}>¡Correcto!</strong>
          <span>{ex.explain}</span>
        </div>
      )}
      {status === "bad" && (
        <div className="ac-feedback bad">
          <strong style={{ color: "var(--l-red-500)" }}>Intenta otra vez</strong>
          <span>Sin penalización: elige otra opción y vuelve a comprobar.</span>
        </div>
      )}

      {status === "ok" ? (
        <Button arrow onClick={() => onComplete(!hadWrong)}>Continuar</Button>
      ) : (
        <Button disabled={picked == null} onClick={verify}>Comprobar</Button>
      )}
    </div>
  );
}

/* ───────── Plantilla 1 · Completa la frase ───────── */
function FillBlankView({ ex, onComplete }: { ex: FillBlankExercise; onComplete: (ok: boolean) => void }) {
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
    <div className="l-stack" style={{ gap: 16 }}>
      <Chip tone="blue" icon="description">{ex.screenText || "Completa la frase"}</Chip>
      <Card>
        <p className="ac-sentence">
          {parts[0]}
          <span className={`ac-blank ${status === "ok" ? "ok" : status === "bad" ? "bad" : ""}`}>
            {selected ?? "______"}
          </span>
          {parts.slice(1).join(" ")}
        </p>
      </Card>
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

      {status === "ok" && (
        <div className="ac-feedback ok">
          <strong style={{ color: "var(--l-green-500)" }}>¡Muy bien!</strong>
          <span>{ex.explain}</span>
        </div>
      )}
      {status === "bad" && (
        <div className="ac-feedback bad">
          <strong style={{ color: "var(--l-red-500)" }}>Lufty te da una pista</strong>
          <span>{ex.wrongHint || "Prueba con otra palabra del banco."}</span>
        </div>
      )}

      {status === "ok" ? (
        <Button arrow onClick={() => onComplete(!hadWrong)}>Continuar</Button>
      ) : (
        <Button disabled={!selected} onClick={check}>Comprobar</Button>
      )}
    </div>
  );
}

/* ───────── Plantilla 2 · Verdadero o falso ───────── */
function TrueFalseView({ ex, onComplete }: { ex: TrueFalseExercise; onComplete: (ok: boolean) => void }) {
  const [status, setStatus] = useState<"idle" | "ok" | "bad">("idle");
  const [hadWrong, setHadWrong] = useState(false);

  function pick(val: boolean) {
    if (status === "ok") return;
    if (val === ex.answer) {
      setStatus("ok");
    } else {
      setHadWrong(true);
      setStatus("bad");
    }
  }

  return (
    <div className="l-stack" style={{ gap: 16 }}>
      <Chip tone="violet">{ex.screenText || "¿Verdadero o falso?"}</Chip>
      <div className="ac-tf-card">{ex.statement}</div>
      <div className="ac-tf-btns">
        <button type="button" className="ac-tf-btn true" disabled={status === "ok"} onClick={() => pick(true)}>
          <Icon name="check_circle" size={20} />Verdadero
        </button>
        <button type="button" className="ac-tf-btn false" disabled={status === "ok"} onClick={() => pick(false)}>
          <Icon name="close" size={20} />Falso
        </button>
      </div>

      {status === "ok" && (
        <div className="ac-feedback ok">
          <strong style={{ color: "var(--l-green-500)" }}>¡Correcto!</strong>
          <span>{ex.explain}</span>
        </div>
      )}
      {status === "bad" && (
        <div className="ac-feedback bad">
          <strong style={{ color: "var(--l-red-500)" }}>Lufty dice:</strong>
          <span>{ex.wrongHint || "Piénsalo de nuevo e intenta otra vez."}</span>
        </div>
      )}

      {status === "ok" && <Button arrow onClick={() => onComplete(!hadWrong)}>Continuar</Button>}
    </div>
  );
}

/* ───────── Plantilla 3 · Ronda rápida (60 s + tiempo extendido ×2) ───────── */
function RapidRoundView({ ex, onComplete }: { ex: RapidRoundExercise; onComplete: (ok: boolean) => void }) {
  const [extended, setExtended] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [idx, setIdx] = useState(0);
  const [wrongMsg, setWrongMsg] = useState("");
  const [hadWrong, setHadWrong] = useState(false);
  const [done, setDone] = useState(false);
  const [timedOut, setTimedOut] = useState(false);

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
    setWrongMsg("");
    setTimedOut(false);
    setSecondsLeft(extended ? 120 : 60);
  }

  function answer(val: boolean) {
    const item = ex.items[idx];
    if (!item) return;
    if (val === item.answer) {
      setWrongMsg("");
      if (idx + 1 >= ex.items.length) setDone(true);
      else setIdx((i) => i + 1);
    } else {
      setHadWrong(true);
      setWrongMsg(ex.wrongHint || "Revisa esta afirmación e inténtalo de nuevo.");
    }
  }

  const current = ex.items[idx];
  return (
    <div className="l-stack" style={{ gap: 14 }}>
      <div className="ac-timer-bar">
        <span className="l-row" style={{ gap: 6 }}>
          <Icon name="schedule" size={16} />{secondsLeft} s · {Math.min(idx + 1, ex.items.length)} de {ex.items.length}
        </span>
        {!extended && !done && (
          <button type="button" className="l-link" style={{ fontSize: 12 }} onClick={toggleExtended}>
            + Tiempo extendido (×2)
          </button>
        )}
      </div>

      <strong style={{ fontSize: 18, lineHeight: "24px" }}>{ex.fixedQuestion}</strong>

      {timedOut ? (
        <Card className="l-center" style={{ gap: 12 }}>
          <Lufty mood="wink" tone="blue" width={72} />
          <strong>Se acabó el tiempo</strong>
          <p className="l-muted">Sin penalización: puedes intentarlo de nuevo o activar tiempo extendido.</p>
          <Button onClick={reset}>Intentar de nuevo</Button>
        </Card>
      ) : done ? (
        <>
          <div className="ac-feedback ok">
            <strong style={{ color: "var(--l-green-500)" }}>¡Ronda completada!</strong>
            <span>{ex.explain}</span>
          </div>
          <Button arrow onClick={() => onComplete(!hadWrong)}>Continuar</Button>
        </>
      ) : (
        <>
          <div className="ac-tf-card">{current?.text}</div>
          <div className="ac-tf-btns">
            <button type="button" className="ac-tf-btn true" onClick={() => answer(true)}>Sí</button>
            <button type="button" className="ac-tf-btn false" onClick={() => answer(false)}>No</button>
          </div>
          {wrongMsg && (
            <div className="ac-feedback bad">
              <strong style={{ color: "var(--l-red-500)" }}>Lufty dice:</strong>
              <span>{wrongMsg}</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ───────── Plantilla 4 · Historia interactiva ───────── */
function StoryChatView({ ex, onComplete }: { ex: StoryChatExercise; onComplete: (ok: boolean) => void }) {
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
    <div className="l-stack" style={{ gap: 16 }}>
      <Chip tone="blue">{ex.screenText || "Historia interactiva"}</Chip>
      <div className="ac-chat-bubble">
        <Lufty mood={status === "ok" ? "happy" : "wink"} tone="blue" width={48} />
        <div className="l-grow">
          <strong style={{ display: "block", fontSize: 12, color: "var(--l-blue-500)", marginBottom: 4 }}>Lufty</strong>
          <span>{ex.luftyMessage}</span>
        </div>
      </div>

      <div className="l-stack" style={{ gap: 8 }}>
        <span className="l-small">Elige tu respuesta:</span>
        {ex.options.map((opt, idx) => {
          const isSel = picked === idx;
          return (
            <button
              key={idx}
              type="button"
              disabled={status === "ok"}
              onClick={() => choose(idx)}
              style={{
                padding: "14px 16px",
                borderRadius: 16,
                border: `1.5px solid ${
                  status === "ok" && isSel
                    ? "var(--l-green-400)"
                    : status === "bad" && isSel
                      ? "var(--l-red-500)"
                      : "var(--l-n-200)"
                }`,
                background:
                  status === "ok" && isSel
                    ? "var(--l-green-50)"
                    : status === "bad" && isSel
                      ? "var(--l-red-50)"
                      : "#fff",
                textAlign: "left",
                fontSize: 14,
                lineHeight: "20px",
                fontWeight: 500,
              }}
            >
              {opt}
            </button>
          );
        })}
      </div>

      {status === "ok" && (
        <div className="ac-feedback ok">
          <strong style={{ color: "var(--l-green-500)" }}>¡Buena decisión!</strong>
          <span>{ex.explain}</span>
        </div>
      )}
      {status === "bad" && (
        <div className="ac-feedback bad">
          <strong style={{ color: "var(--l-red-500)" }}>Lufty responde:</strong>
          <span>{ex.wrongHint || "Prueba otra respuesta."}</span>
        </div>
      )}

      {status === "ok" && <Button arrow onClick={() => onComplete(!hadWrong)}>Continuar</Button>}
    </div>
  );
}

/* ───────── Plantilla 5 · Memoria (12 cartas · 6 parejas) ───────── */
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

function MemoryView({ ex, onComplete }: { ex: MemoryExercise; onComplete: (ok: boolean) => void }) {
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
  const [mismatch, setMismatch] = useState(false);

  const totalPairs = Math.min(6, ex.pairs.length);
  const completed = matchedPairs.size >= totalPairs;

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

  return (
    <div className="l-stack" style={{ gap: 14 }}>
      <div className="l-row between">
        <Chip tone="violet">{ex.screenText || "Encuentra las parejas"}</Chip>
        <span className="l-small">{matchedPairs.size} de {totalPairs} · {moves} mov.</span>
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
              {isOpen ? card.text : "LUFT"}
            </button>
          );
        })}
      </div>

      {mismatch && (
        <p className="l-small" style={{ color: "var(--l-amber-500)", textAlign: "center" }}>
          {ex.wrongHint || "No son pareja. Intenta de nuevo."}
        </p>
      )}

      {completed && (
        <>
          <div className="ac-feedback ok">
            <strong style={{ color: "var(--l-green-500)" }}>¡Todas las parejas encontradas!</strong>
            <span>{ex.explain}</span>
          </div>
          <Button arrow onClick={() => onComplete(true)}>Continuar</Button>
        </>
      )}
    </div>
  );
}

/* ───────── Plantilla 6 · Sopa de letras (8 × 8, toque o arrastre) ───────── */
function buildWordGrid(words: string[], seed: string): { grid: string[][]; placements: Record<string, string[]> } {
  const N = 8;
  const grid: string[][] = Array.from({ length: N }, () => Array.from({ length: N }, () => ""));
  const placements: Record<string, string[]> = {};
  const cleanWords = words.map((w) => w.toUpperCase().slice(0, N));

  // Coloca cada palabra horizontal o vertical de forma determinista y sin conflictos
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

function WordSearchView({ ex, onComplete }: { ex: WordSearchExercise; onComplete: (ok: boolean) => void }) {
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
      setHintMsg(ex.wrongHint || "Esa combinación no es una de las 5 palabras. Intenta otra vez.");
    }
  }

  return (
    <div className="l-stack" style={{ gap: 12 }}>
      <p style={{ fontSize: 15, fontWeight: 600 }}>{ex.screenText || "Encuentra las 5 palabras"}</p>
      <p className="l-small">Toca la primera y la última letra de cada palabra (horizontal o vertical).</p>
      <div className="ac-ws-words">
        {targetWords.map((w) => (
          <span key={w} className={`ac-ws-word ${foundWords.includes(w) ? "found" : ""}`}>{w}</span>
        ))}
      </div>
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
      {hintMsg && <p className="l-small" style={{ color: "var(--l-amber-500)" }}>{hintMsg}</p>}
      {completed && (
        <>
          <div className="ac-feedback ok">
            <strong style={{ color: "var(--l-green-500)" }}>¡Todas encontradas!</strong>
            <span>{ex.explain}</span>
          </div>
          <Button arrow onClick={() => onComplete(true)}>Continuar</Button>
        </>
      )}
    </div>
  );
}

/* ───────── Plantilla 7 · Adivina la palabra ───────── */
const KEYS = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ".split("");

function GuessWordView({ ex, onComplete }: { ex: GuessWordExercise; onComplete: (ok: boolean) => void }) {
  const target = ex.word.toUpperCase();
  const [guessed, setGuessed] = useState<Set<string>>(new Set());
  const [wrongLetter, setWrongLetter] = useState(false);

  const solved = target.split("").every((ch) => guessed.has(ch));

  function press(ch: string) {
    if (solved || guessed.has(ch)) return;
    const next = new Set(guessed);
    next.add(ch);
    setGuessed(next);
    setWrongLetter(!target.includes(ch));
  }

  return (
    <div className="l-stack" style={{ gap: 16 }}>
      <Chip tone="amber">{ex.screenText || "Adivina la palabra"}</Chip>
      <div className="ac-chat-bubble">
        <Lufty mood={solved ? "happy" : "wink"} tone="blue" width={46} />
        <div className="l-grow">
          <strong style={{ display: "block", fontSize: 12, color: "var(--l-blue-500)" }}>Pista de Lufty</strong>
          <span>{ex.hint}</span>
        </div>
      </div>

      <div className="ac-gw-slots" aria-label="Casillas de la palabra">
        {target.split("").map((ch, idx) => {
          const shown = guessed.has(ch);
          return (
            <span key={idx} className={`ac-gw-slot ${solved ? "ok" : shown ? "filled" : ""}`}>
              {shown ? ch : ""}
            </span>
          );
        })}
      </div>

      {wrongLetter && !solved && (
        <p className="l-small" style={{ color: "var(--l-amber-500)", textAlign: "center" }}>
          {ex.wrongHint || "Esa letra no va. Sigue intentando sin perder vidas."}
        </p>
      )}

      {!solved ? (
        <div className="ac-kb" role="group" aria-label="Teclado">
          {KEYS.map((ch) => {
            const used = guessed.has(ch);
            const ok = used && target.includes(ch);
            return (
              <button
                key={ch}
                type="button"
                disabled={used}
                className={used ? (ok ? "used-ok" : "used-bad") : ""}
                onClick={() => press(ch)}
              >
                {ch}
              </button>
            );
          })}
        </div>
      ) : (
        <>
          <div className="ac-feedback ok">
            <strong style={{ color: "var(--l-green-500)" }}>¡Palabra descubierta: {target}!</strong>
            <span>{ex.explain}</span>
          </div>
          <Button arrow onClick={() => onComplete(true)}>Continuar</Button>
        </>
      )}
    </div>
  );
}
