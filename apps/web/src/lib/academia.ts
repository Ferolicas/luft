import rawModules from "./academia-data.json";
import type { DashboardData } from "./types";

export interface QuestionExercise {
  id: string;
  type: "question";
  prompt: string;
  options: string[];
  correct: number;
  explain: string;
  lessonRef?: string;
}

export interface FillBlankExercise {
  id: string;
  type: "fill_blank";
  template: 1;
  screenText: string;
  sentence: string;
  bank: string[];
  answer: string;
  explain: string;
  wrongHint: string;
}

export interface TrueFalseExercise {
  id: string;
  type: "true_false";
  template: 2;
  screenText: string;
  statement: string;
  answer: boolean;
  explain: string;
  wrongHint: string;
}

export interface RapidRoundExercise {
  id: string;
  type: "rapid_round";
  template: 3;
  screenText: string;
  fixedQuestion: string;
  items: Array<{ text: string; answer: boolean }>;
  explain: string;
  wrongHint: string;
}

export interface StoryChatExercise {
  id: string;
  type: "story_chat";
  template: 4;
  screenText: string;
  luftyMessage: string;
  options: string[];
  correct: number;
  explain: string;
  wrongHint: string;
}

export interface MemoryExercise {
  id: string;
  type: "memory";
  template: 5;
  screenText: string;
  pairs: Array<{ term: string; definition: string }>;
  explain: string;
  wrongHint: string;
}

export interface WordSearchExercise {
  id: string;
  type: "word_search";
  template: 6;
  screenText: string;
  words: string[];
  explain: string;
  wrongHint: string;
}

export interface GuessWordExercise {
  id: string;
  type: "guess_word";
  template: 7;
  screenText: string;
  word: string;
  hint: string;
  explain: string;
  wrongHint: string;
}

export type AcademiaExercise =
  | QuestionExercise
  | FillBlankExercise
  | TrueFalseExercise
  | RapidRoundExercise
  | StoryChatExercise
  | MemoryExercise
  | WordSearchExercise
  | GuessWordExercise;

export interface AcademiaLesson {
  id: string;
  title: string;
  cardTitle: string;
  objective: string;
  singleIdea: string;
  closingQuote: string;
  durationMin: number;
  exercises: AcademiaExercise[];
}

export interface AcademiaModule {
  number: number;
  slug: string;
  level: number;
  levelTitle: string;
  senda: "A" | "B" | null;
  title: string;
  openingMessage: string;
  closingMessage: string;
  medal: string;
  p10: {
    kind: string;
    title: string;
    description: string;
  };
  durationMin: number;
  lessons: AcademiaLesson[];
  quiz: QuestionExercise[];
}

export const ACADEMIA_MODULES: AcademiaModule[] = rawModules as AcademiaModule[];

export interface LevelInfo {
  level: number;
  name: string;
  subtitle: string;
  optional?: boolean;
  sendas?: {
    A: { title: string; subtitle: string; modules: number[] };
    B: { title: string; subtitle: string; modules: number[] };
  };
}

export const ACADEMIA_LEVELS: LevelInfo[] = [
  {
    level: 1,
    name: "Nivel 1 · El Despegue",
    subtitle: "Reconocer dónde estoy parado",
  },
  {
    level: 2,
    name: "Nivel 2 · Aprender y protegerme",
    subtitle: "Elige por cuál senda empezar; completa ambas para avanzar",
    sendas: {
      A: {
        title: "Senda A · Tu historial y el costo real",
        subtitle: "Módulos 3 y 4 · Historial crediticio, tasas y extractos",
        modules: [3, 4],
      },
      B: {
        title: "Senda B · Protección y derechos",
        subtitle: "Módulos 5 y 6 · Fraudes, gota a gota y habeas data",
        modules: [5, 6],
      },
    },
  },
  {
    level: 3,
    name: "Nivel 3 · Crecer con independencia",
    subtitle: "Elige por cuál senda empezar; completa ambas para avanzar",
    sendas: {
      A: {
        title: "Senda A · Metas y rendimiento",
        subtitle: "Módulos 7 y 8 · Ahorro programado, inflación e interés compuesto",
        modules: [7, 8],
      },
      B: {
        title: "Senda B · Sueldo, impuestos y futuro",
        subtitle: "Módulos 9 y 10 · Contratos, RUT, renta, seguros y pensión",
        modules: [9, 10],
      },
    },
  },
  {
    level: 4,
    name: "Nivel 4 · Maestría",
    subtitle: "Ramas opcionales de profundidad patrimonial",
    optional: true,
  },
];

export const SENDA_PREF_KEY = "luft_academia_sendas";

export function readSendaPrefs(): Record<number, "A" | "B"> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(SENDA_PREF_KEY) || "{}") as Record<number, "A" | "B">;
  } catch {
    return {};
  }
}

export function saveSendaPref(level: number, senda: "A" | "B") {
  if (typeof window === "undefined") return;
  try {
    const cur = readSendaPrefs();
    cur[level] = senda;
    localStorage.setItem(SENDA_PREF_KEY, JSON.stringify(cur));
  } catch {
    /* sin almacenamiento */
  }
}

export function getModuleBySlug(slug: string): AcademiaModule | null {
  return ACADEMIA_MODULES.find((m) => m.slug === slug) ?? null;
}

export function getLessonById(mod: AcademiaModule, lessonId: string): AcademiaLesson | null {
  return mod.lessons.find((l) => l.id === lessonId) ?? null;
}

const DEFAULT_MEDIA_CDN_URL = "https://luft.com.co/cdn";

/** Lecciones con video vertical MP4 publicado en el CDN del VPS (Módulos 1 al 10 = 50 lecciones). */
export const ACADEMIA_VIDEO_LESSON_IDS: ReadonlySet<string> = new Set(
  ACADEMIA_MODULES.filter((m) => m.number >= 1 && m.number <= 10).flatMap((m) => m.lessons.map((l) => l.id)),
);

export function getMediaCdnBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_MEDIA_CDN_URL?.trim();
  return (configured || DEFAULT_MEDIA_CDN_URL).replace(/\/+$/, "");
}

export function hasLessonVideo(lessonId: string): boolean {
  return ACADEMIA_VIDEO_LESSON_IDS.has(lessonId);
}

export function getLessonVideoUrl(lessonId: string): string | null {
  if (!hasLessonVideo(lessonId)) return null;
  return `${getMediaCdnBaseUrl()}/academia/videos/${encodeURIComponent(lessonId)}.mp4`;
}

export function getLessonPosterUrl(lessonId: string): string | null {
  if (!hasLessonVideo(lessonId)) return null;
  return `${getMediaCdnBaseUrl()}/academia/posters/${encodeURIComponent(lessonId)}.webp`;
}

export function formatVideoTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

export interface ModuleProgressState {
  dbId: string | null;
  completedKeys: Set<string>;
  completedCount: number;
  totalLessons: number;
  allLessonsDone: boolean;
  quizPassed: boolean;
  quizScore: number | null;
  completed: boolean;
}

export function getModuleProgress(
  mod: AcademiaModule,
  learning: DashboardData["learning"],
): ModuleProgressState {
  const dbMod = learning.find((item) => item.slug === mod.slug);
  const completedKeys = new Set<string>(dbMod?.completedKeys ?? []);
  // Fallback si el backend devolvió solo completedLessons
  if (completedKeys.size === 0 && dbMod && dbMod.completedLessons > 0) {
    mod.lessons.slice(0, dbMod.completedLessons).forEach((l) => completedKeys.add(l.id));
  }
  const completedCount = mod.lessons.filter((l) => completedKeys.has(l.id)).length;
  const allLessonsDone = completedCount >= mod.lessons.length;
  const quizPassed = Boolean(dbMod?.quizPassed);
  return {
    dbId: dbMod?.id ?? null,
    completedKeys,
    completedCount,
    totalLessons: mod.lessons.length,
    allLessonsDone,
    quizPassed,
    quizScore: dbMod?.quizScore ?? null,
    completed: allLessonsDone && quizPassed,
  };
}

export function isLevelCompleted(level: number, learning: DashboardData["learning"]): boolean {
  const mods = ACADEMIA_MODULES.filter((m) => m.level === level);
  return mods.length > 0 && mods.every((m) => getModuleProgress(m, learning).completed);
}

export function isLevelUnlocked(level: number, learning: DashboardData["learning"]): boolean {
  if (level <= 1) return true;
  return isLevelCompleted(level - 1, learning);
}

export function isSendaCompleted(
  level: number,
  senda: "A" | "B",
  learning: DashboardData["learning"],
): boolean {
  const mods = ACADEMIA_MODULES.filter((m) => m.level === level && m.senda === senda);
  return mods.length > 0 && mods.every((m) => getModuleProgress(m, learning).completed);
}

export function isModuleUnlocked(
  mod: AcademiaModule,
  learning: DashboardData["learning"],
  sendaPrefs: Record<number, "A" | "B">,
): boolean {
  if (!isLevelUnlocked(mod.level, learning)) return false;
  if (mod.number === 1) return true;
  if (!mod.senda) {
    const prev = ACADEMIA_MODULES.find((m) => m.number === mod.number - 1);
    return prev ? getModuleProgress(prev, learning).completed : true;
  }
  const chosen = sendaPrefs[mod.level];
  const levelModsInSenda = ACADEMIA_MODULES.filter(
    (m) => m.level === mod.level && m.senda === mod.senda,
  ).sort((a, b) => a.number - b.number);
  const idx = levelModsInSenda.findIndex((m) => m.number === mod.number);
  // Si aún no eligió senda, ambas sendas del nivel están listas para elegir el primer módulo
  if (!chosen) return idx === 0;
  // Si es la senda elegida, el primero está abierto y el segundo abre al terminar el primero
  if (chosen === mod.senda) {
    if (idx === 0) return true;
    return getModuleProgress(levelModsInSenda[idx - 1], learning).completed;
  }
  // Si es la otra senda, se abre automáticamente al completar la senda elegida
  if (!isSendaCompleted(mod.level, chosen, learning)) return false;
  if (idx === 0) return true;
  return getModuleProgress(levelModsInSenda[idx - 1], learning).completed;
}

export function exerciseLabel(ex: AcademiaExercise): string {
  switch (ex.type) {
    case "question": return "Pregunta";
    case "fill_blank": return "Completa la frase";
    case "true_false": return "Verdadero o falso";
    case "rapid_round": return "Ronda rápida";
    case "story_chat": return "Historia interactiva";
    case "memory": return "Juego de memoria";
    case "word_search": return "Sopa de letras";
    case "guess_word": return "Adivina la palabra";
  }
}
