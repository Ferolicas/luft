"use client";

import { useEffect, useState } from "react";
import { firstName, useLuft } from "@/components/luft/shell";
import { BackButton, Button, Chip, Icon, Lufty, ScoreGauge, scoreBand, Screen, Spark } from "@/components/luft/ui";
import { api } from "@/lib/api";
import { isSettled } from "@/lib/credit";
import { monthName } from "@/lib/journey";
import type { MatchingView } from "@/lib/v2/types";

const STEP_TONES = ["#2457f5", "#87a4ff", "#b8c9ff", "#e9eeff", "#ffffff", "#f4bd45"] as const;

export default function WrappedPage() {
  const { user, data } = useLuft();
  const [slide, setSlide] = useState(0);
  const [matching, setMatching] = useState<MatchingView | null>(null);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    api<MatchingView>("/matching").then(setMatching).catch(() => undefined);
  }, []);

  const totalSlides = 7;
  const rows = data.credit?.loan?.installments ?? [];
  const paidRows = rows.filter(isSettled);
  const totalQuota = rows.length || 6;
  const paidCount = paidRows.length;
  const scoreHistory = data.scoreHistory ?? [];
  const currentScore = data.profile?.currentScore ?? scoreHistory.find((s) => s.score != null)?.score ?? null;
  const oldestScore = [...scoreHistory].reverse().find((s) => s.score != null)?.score ?? null;
  const scoreDelta = currentScore != null && oldestScore != null ? currentScore - oldestScore : null;
  const scoreMeta = currentScore != null ? scoreBand(currentScore) : null;

  const learning = data.learning ?? [];
  const completedModules = learning.filter((m) => {
    const total = m.lessons?.length ?? (m as { lessonsCount?: number }).lessonsCount ?? 0;
    return total > 0 && m.completedLessons >= total;
  });
  const totalLessons = learning.reduce((s, m) => s + m.completedLessons, 0);
  const totalMinutes = completedModules.reduce((s, m) => s + m.durationMin, 0);
  const allBadges = data.progress?.badges ?? [];
  const badges = allBadges.filter((b) => b.earned);
  const bestMatch = matching?.results?.find((r) => r.status === "ELEGIBLE") ?? matching?.results?.find((r) => r.status === "CON_BRECHAS") ?? matching?.results?.[0] ?? null;
  const matchPercent = bestMatch ? Math.round(bestMatch.fitPercent) : null;

  const bgClass = slide === 1 || slide === 4 || slide === 6 ? "cobalt" : slide === 3 ? "violet" : "navy";
  const created = (user as { createdAt?: string }).createdAt;
  const months = created ? Math.max(1, Math.round((now - new Date(created).getTime()) / (30 * 86_400_000))) : 1;

  return (
    <Screen blue>
      <div className={`l-wrapped-screen ${bgClass}`}>
        <div className="l-segments" style={{ marginBottom: 12 }} role="progressbar" aria-label={`Lámina ${slide + 1} de ${totalSlides}`} aria-valuenow={slide + 1} aria-valuemin={1} aria-valuemax={totalSlides}>
          {Array.from({ length: totalSlides }, (_, idx) => (
            <i key={idx} style={{ background: idx <= slide ? "#fff" : "rgba(135,164,255,.45)", height: 4 }} />
          ))}
        </div>

        <div className="l-row between" style={{ marginBottom: 20 }}>
          <strong style={{ fontSize: 14, fontWeight: 500 }}>Tu recorrido</strong>
          <BackButton href="/app" icon="close" label="Cerrar recorrido" light />
        </div>

        <div className="l-grow l-stack" style={{ gap: 18, justifyContent: "center" }}>
          {slide === 0 && (
            <div className="l-stack" style={{ gap: 14 }}>
              <span className="l-overline" style={{ color: "var(--l-violet-100)" }}>TU RECORRIDO LUFT</span>
              <div>
                <div className="l-wrapped-num">{months}</div>
                <div className="l-wrapped-unit">{months === 1 ? "mes" : "meses"}</div>
                <h1 style={{ fontSize: 24, lineHeight: "30px", fontWeight: 700, marginTop: 6 }}>construyendo tu<br />historial financiero</h1>
              </div>
              <div style={{ padding: "12px 0", position: "relative" }}>
                <Spark size={14} style={{ position: "absolute", right: 24, top: 8, color: "var(--l-violet-100)" }} />
                <Lufty mood="happy" tone="white" width={132} motion="hop soft" />
              </div>
              <p style={{ fontSize: 16, lineHeight: "22px", color: "var(--l-blue-50)" }}>
                {firstName(user.fullName)}, esto es lo que llevas.<br />Avanza y descúbrelo.
              </p>
            </div>
          )}

          {slide === 1 && (
            <div className="l-stack" style={{ gap: 14 }}>
              <span className="l-overline" style={{ color: "var(--l-blue-50)" }}>TUS CUOTAS</span>
              <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
                <span className="l-wrapped-num">{paidCount}</span>
                <span className="l-wrapped-unit" style={{ color: "var(--l-blue-50)" }}>/{totalQuota}</span>
              </div>
              <h1 style={{ fontSize: 24, lineHeight: "30px", fontWeight: 700 }}>
                {paidCount > 0 ? "cuotas pagadas en tu plan." : "cuotas listas para construir historial."}
              </h1>
              <div className="l-wrapped-steps" aria-hidden="true">
                {Array.from({ length: 6 }, (_, i) => {
                  const row = rows[i];
                  const h = 44 + i * 24;
                  const dark = i >= 1 && i <= 4;
                  const done = i < paidCount;
                  return (
                    <div key={i} className="l-wrapped-step" style={{ height: h, background: STEP_TONES[i], color: dark ? "#00238f" : "#fff" }}>
                      <Icon name={i === 5 ? "flag" : "check"} size={18} />
                      <span>{row ? monthName(row.dueDate) : done ? "✓" : `C${i + 1}`}</span>
                    </div>
                  );
                })}
              </div>
              <div style={{ alignSelf: "flex-start" }}>
                <span className="l-wrapped-sticker" style={{ background: "#fff", color: "#00238f" }}>
                  <Icon name="local_fire_department_fill" size={18} />Racha x{data.progress?.paymentStreak ?? 0}
                </span>
              </div>
            </div>
          )}

          {slide === 2 && (
            <div className="l-stack" style={{ gap: 14 }}>
              <span className="l-overline" style={{ color: "var(--l-violet-100)" }}>TU SCORE</span>
              <div>
                <div className="l-wrapped-num">{scoreDelta && scoreDelta > 0 ? `+${scoreDelta}` : currentScore ?? "—"}</div>
                <h1 style={{ fontSize: 24, lineHeight: "30px", fontWeight: 700, color: "var(--l-violet-100)", marginTop: 4 }}>
                  {scoreDelta && scoreDelta > 0 ? `puntos en ${months} meses` : currentScore ? "tu puntaje actual" : "listo para consultar"}
                </h1>
              </div>
              <div style={{ background: "rgba(255,255,255,.06)", borderRadius: 24, padding: 16 }}>
                <ScoreGauge score={currentScore} label={scoreMeta?.label ?? "Tu score crediticio"} />
                {oldestScore != null && currentScore != null && oldestScore !== currentScore && (
                  <p style={{ textAlign: "center", fontSize: 13, color: "var(--l-blue-50)", marginTop: 8 }}>Antes: {oldestScore}</p>
                )}
              </div>
            </div>
          )}

          {slide === 3 && (
            <div className="l-stack" style={{ gap: 16 }}>
              <span className="l-overline" style={{ color: "#fff" }}>TU ESCUELA LUFT</span>
              <div>
                <div className="l-wrapped-num">{completedModules.length}</div>
                <div className="l-wrapped-unit" style={{ color: "#fff" }}>{completedModules.length === 1 ? "curso" : "cursos"}</div>
                <h1 style={{ fontSize: 24, lineHeight: "30px", fontWeight: 700, marginTop: 4 }}>completados. Aprendiste mientras construías.</h1>
              </div>
              <div className="l-wrapped-stickers">
                {(completedModules.length > 0 ? completedModules : learning).slice(0, 3).map((m, i) => (
                  <span key={m.id ?? m.slug ?? i} className="l-wrapped-sticker" style={{ background: i % 2 === 0 ? "#fff" : "#00124b", color: i % 2 === 0 ? "#00238f" : "#fff" }}>
                    <Icon name={i === 0 ? "payments" : i === 1 ? "receipt_long" : "speed"} size={16} />{m.title}
                  </span>
                ))}
              </div>
              <div className="l-stack" style={{ gap: 4 }}>
                <div className="l-row" style={{ gap: 10 }}><strong style={{ fontSize: 40 }}>{totalLessons}</strong><span>lecciones</span></div>
                <div className="l-row" style={{ gap: 10 }}><strong style={{ fontSize: 40 }}>{totalMinutes || totalLessons * 4}</strong><span>minutos de estudio</span></div>
                <div className="l-row" style={{ gap: 10 }}><strong style={{ fontSize: 40 }}>+{data.progress?.xp ?? 0}</strong><span>XP ganados</span></div>
              </div>
            </div>
          )}

          {slide === 4 && (
            <div className="l-stack" style={{ gap: 16 }}>
              <span className="l-overline" style={{ color: "var(--l-blue-50)" }}>TUS LOGROS</span>
              <div>
                <div className="l-wrapped-num">{data.progress?.badgesEarned ?? badges.length}</div>
                <div className="l-wrapped-unit" style={{ color: "#fff" }}>insignias</div>
                <h1 style={{ fontSize: 24, lineHeight: "30px", fontWeight: 700, marginTop: 4 }}>desbloqueadas hasta hoy.</h1>
              </div>
              <div className="l-medals" style={{ margin: "6px 0" }}>
                {(badges.length > 0 ? badges : allBadges).slice(0, 6).map((badge) => (
                  <div key={badge.key}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/luft/medal-${badge.earned ? badge.tone : "locked"}.svg`} alt={badge.title} style={{ width: 58 }} />
                    <strong style={{ color: "#fff" }}>{badge.title}</strong>
                  </div>
                ))}
              </div>
              <div className="l-stack" style={{ gap: 2 }}>
                <strong style={{ fontSize: 24 }}>Nivel {data.progress?.level ?? 1} alcanzado</strong>
                <span style={{ fontSize: 14, color: "var(--l-blue-50)" }}>{data.progress?.xp ?? 0} XP acumulados</span>
              </div>
            </div>
          )}

          {slide === 5 && (() => {
            const rawArch = data.profile?.archetype as string | { name?: string; summary?: string } | null | undefined;
            const archName = data.route?.archetype?.name ?? (typeof rawArch === "string" ? rawArch : rawArch?.name) ?? "Constructor constante";
            const archSummary = (typeof rawArch === "object" && rawArch?.summary) || "Construyes hábitos constantes, aprendes a tu ritmo y ordenas tus metas.";
            return (
              <div className="l-stack" style={{ gap: 14 }}>
                <span className="l-overline" style={{ color: "var(--l-violet-100)" }}>TU PERFIL LUFT</span>
                <div>
                  <div style={{ fontSize: 20, fontWeight: 700, color: "var(--l-blue-50)" }}>Eres</div>
                  <h1 style={{ fontSize: 38, lineHeight: "42px", fontWeight: 700 }}>{archName}</h1>
                </div>
                <p style={{ fontSize: 15, lineHeight: "21px", color: "var(--l-blue-50)" }}>{archSummary}</p>
                <div className="l-wrapped-traits">
                  <div><strong>{data.progress?.paymentStreak ?? 0}</strong><span>cuotas seguidas construyendo tu racha</span></div>
                  <div><strong>{data.streak?.currentDays ?? data.progress?.streakDays ?? 0} días</strong><span>de racha de aprendizaje activa</span></div>
                  <div><strong>{totalLessons}</strong><span>lecciones en {completedModules.length} cursos completados</span></div>
                </div>
              </div>
            );
          })()}

          {slide === 6 && (
            <div className="l-stack l-center" style={{ gap: 16 }}>
              <span className="l-overline" style={{ color: "var(--l-blue-50)" }}>TU MATCH BANCARIO</span>
              {bestMatch && matchPercent != null ? (
                <>
                  <div className="l-level-ring" style={{ "--p": matchPercent } as React.CSSProperties}>
                    <div style={{ position: "relative", textAlign: "center" }}>
                      <strong style={{ fontSize: 34, display: "block" }}>{matchPercent}%</strong>
                      <small style={{ fontSize: 12 }}>de match</small>
                    </div>
                  </div>
                  <Chip tone="blue">{bestMatch.institution.name}</Chip>
                  <h1 style={{ fontSize: 26, lineHeight: "32px", fontWeight: 700 }}>Tu crédito soñado<br />está más cerca</h1>
                  <p style={{ fontSize: 14, color: "var(--l-blue-50)" }}>{bestMatch.product.name}*</p>
                  <small style={{ fontSize: 11, color: "rgba(255,255,255,.78)" }}>*Sujeto a estudio de crédito del banco aliado.</small>
                </>
              ) : (
                <>
                  <div className="l-halo on-blue"><Lufty mood="happy" tone="white" width={140} /></div>
                  <h1 style={{ fontSize: 26, lineHeight: "32px", fontWeight: 700 }}>Explora tus oportunidades</h1>
                  <p style={{ fontSize: 14, color: "var(--l-blue-50)" }}>
                    Revisa en Oportunidades qué entidades y productos encajan hoy con tu perfil sin comprometer tu puntaje.
                  </p>
                </>
              )}
            </div>
          )}
        </div>

        <div className="l-row" style={{ gap: 10, marginTop: 16 }}>
          {slide > 0 && <Button variant="secondary" onClick={() => setSlide(slide - 1)}>Anterior</Button>}
          {slide < totalSlides - 1 ? (
            <Button variant="white" arrow onClick={() => setSlide(slide + 1)}>
              {slide === 0 ? "Toca para empezar" : "Siguiente"}
            </Button>
          ) : (
            <Button variant="white" href="/app/oportunidades" arrow>
              {bestMatch ? "Ver mi oferta" : "Ver oportunidades"}
            </Button>
          )}
        </div>
      </div>
    </Screen>
  );
}
