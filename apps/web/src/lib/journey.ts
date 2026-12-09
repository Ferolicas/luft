import { api } from "./api";
import { STUDIES_KEY, type DreamCreditGoal, type FamilyTarget, type LifeMoment, type PendingStudies } from "./experience";

const CLASSIFICATION_KEY = "luft_classification";
const BUREAU_KEY = "luft_bureau_consent";

export const MIN_ADULT_AGE = 18;
export const MAX_YOUTH_AGE = 25;

export type Goal = "IMPROVE_SCORE" | "START" | "GUIDE_YOUTH";
export type CreditExperience = "UP_TO_DATE" | "LATE" | "NONE";
export type { DreamCreditGoal, FamilyTarget, LifeMoment };

function read<T>(key: string): T | null {
  try { const raw = window.localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : null; } catch { return null; }
}
function write(key: string, value: unknown) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* almacenamiento no disponible */ }
}

export type PendingClassification = {
  goal?: Goal;
  creditExperience?: CreditExperience;
  lifeMoment?: LifeMoment;
  familyTarget?: FamilyTarget;
  dreamCreditGoal?: DreamCreditGoal;
};

export const pendingClassification = () => read<PendingClassification>(CLASSIFICATION_KEY) ?? {};
export const rememberClassification = (value: PendingClassification) => write(CLASSIFICATION_KEY, { ...pendingClassification(), ...value });
export const replaceClassification = (value: PendingClassification) => write(CLASSIFICATION_KEY, value);

/** Auto-formats user digits into DD/MM/AAAA while typing (and keeps ISO strings readable). */
export function formatBirthDateInput(raw: string): string {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

/** Parses DD/MM/AAAA or YYYY-MM-DD into validated ISO YYYY-MM-DD (Bogota timezone). */
export function parseBirthDate(raw: string, now: Date = new Date()): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let year: number;
  let month: number;
  let day: number;
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed);
  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else if (dmyMatch) {
    day = Number(dmyMatch[1]);
    month = Number(dmyMatch[2]);
    year = Number(dmyMatch[3]);
  } else {
    return null;
  }
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  const iso = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const todayBogota = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  if (iso > todayBogota) return null;
  return iso;
}

/** Completed years of age in Bogota timezone. */
export function calculateAgeYears(birthDateIso: string, now: Date = new Date()): number {
  const [bY, bM, bD] = birthDateIso.split("-").map(Number);
  const todayBogota = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const [rY, rM, rD] = todayBogota.split("-").map(Number);
  let age = rY - bY;
  if (rM < bM || (rM === bM && rD < bD)) age -= 1;
  return age;
}
export const pendingStudies = () => read<PendingStudies>(STUDIES_KEY);
export const rememberStudies = (value: PendingStudies) => write(STUDIES_KEY, value);
export const rememberBureauConsent = (accepted: boolean) => write(BUREAU_KEY, accepted);

/**
 * Runs once the session exists (after phone verification): saves the answers
 * given before registering and, only if the person authorized it, requests the
 * initial bureau inquiry. Each step is independent and never blocks the next.
 */
export async function syncAfterSignup() {
  const classification = pendingClassification();
  if (classification.goal && classification.creditExperience) {
    try { await api("/luft/classification", { method: "PUT", body: JSON.stringify(classification) }); window.localStorage.removeItem(CLASSIFICATION_KEY); } catch { /* se puede responder luego desde el perfil */ }
  }
  const studies = pendingStudies();
  if (studies && (studies.notStudying || studies.institution.trim().length >= 2)) {
    try { await api("/luft/studies", { method: "PUT", body: JSON.stringify(studies) }); window.localStorage.removeItem(STUDIES_KEY); } catch { /* se puede completar luego */ }
  }
  if (read<boolean>(BUREAU_KEY)) {
    try {
      await api("/luft/consents", { method: "POST", body: JSON.stringify({ kind: "BUREAU_QUERY", accepted: true, version: "2026-09-01", deviceMeta: { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } }) });
      await api("/luft/score/initial", { method: "POST", body: JSON.stringify({ provider: "DATACREDITO" }) });
    } catch { /* la consulta se puede solicitar desde "Mi puntaje" */ }
    try { window.localStorage.removeItem(BUREAU_KEY); } catch { /* sin almacenamiento */ }
  }
}

export const longDate = (value: string | Date) => new Date(value).toLocaleDateString("es-CO", { day: "numeric", month: "long", timeZone: "UTC" });
export const shortDate = (value: string | Date) => new Date(value).toLocaleDateString("es-CO", { day: "numeric", month: "short", timeZone: "UTC" }).replace(".", "").replace(" de ", " ");
/** "15 dic 2026" */
export const shortDateYear = (value: string | Date) => `${shortDate(value)} ${new Date(value).getUTCFullYear()}`;
/** "mayo de 2027" */
export const monthYear = (value: string | Date) => new Date(value).toLocaleDateString("es-CO", { month: "long", year: "numeric", timeZone: "UTC" });
/** "dic" */
export const monthName = (value: string | Date) => new Date(value).toLocaleDateString("es-CO", { month: "short", timeZone: "UTC" }).replace(".", "");
/** "hace 5 minutos", "ayer", "12 nov" */
export function relativeTime(value: string | Date) {
  const minutes = Math.round((new Date(value).getTime() - Date.now()) / 60_000);
  const format = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
  if (Math.abs(minutes) < 1) return "ahora";
  if (Math.abs(minutes) < 60) return format.format(minutes, "minute");
  if (Math.abs(minutes) < 1440) return format.format(Math.round(minutes / 60), "hour");
  if (Math.abs(minutes) < 10_080) return format.format(Math.round(minutes / 1440), "day");
  return new Date(value).toLocaleDateString("es-CO", { day: "numeric", month: "short" }).replace(".", "");
}
export const daysUntil = (value: string | Date) => Math.round((new Date(value).getTime() - Date.now()) / 86_400_000);
