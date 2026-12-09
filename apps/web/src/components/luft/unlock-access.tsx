"use client";

import { useRouter } from "next/navigation";
import { DREAM_GOALS, type DreamCreditGoal } from "@/lib/experience";
import { Button, Icon, Screen } from "./ui";

export type UnlockVariant = "dream" | "route" | "ladder";

export function UnlockAccess({
  variant,
  dreamGoal,
  lockedModuleTitle,
  priceNote = "6 cuotas de $190.000 con Startif",
  onClose,
}: {
  variant: UnlockVariant;
  dreamGoal?: DreamCreditGoal | null;
  lockedModuleTitle?: string;
  priceNote?: string;
  onClose?: () => void;
}) {
  const router = useRouter();
  const handleClose = onClose ?? (() => router.push("/app"));
  const dream = DREAM_GOALS.find((g) => g.value === dreamGoal) ?? DREAM_GOALS[0];

  const ctaLabel =
    variant === "dream"
      ? "Empezar a construirlo"
      : variant === "route"
        ? "Desbloquear mi ruta"
        : "Subir mi primer escalón";

  return (
    <Screen blue className="l-unlock-screen">
      <div className="l-unlock">
        {/* Ambient background glows & concentric halos */}
        <div className="l-unlock-bg" aria-hidden="true">
          <i className="glow-main" />
          <i className="glow-accent" />
          <i className="halo-outer" />
          <i className="halo-inner" />
          <i className={`sparkle ${variant === "route" ? "right" : "left"}`} />
        </div>

        {/* Top Bar: white 40x40 Close button + glass "Función del plan completo" chip */}
        <div className="l-unlock-top">
          <button type="button" className="l-unlock-close" aria-label="Cerrar" onClick={handleClose}>
            <Icon name="close" size={20} />
          </button>
          <span className="l-unlock-chip">
            <Icon name="lock" size={14} />
            <span>Función del plan completo</span>
          </span>
        </div>

        {/* Variant A: 157_5001-66675 — Dream Credit */}
        {variant === "dream" && (
          <div className="l-unlock-stage">
            <div className="l-unlock-dream-card">
              <div className="art">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={dream.image} alt="" />
              </div>
              <div className="copy">
                <span className="eyebrow">TU CRÉDITO SOÑADO · {dream.eyebrowLabel}</span>
                <strong>{dream.heroTitle}</strong>
                <small>{dream.heroSubtitle}</small>
              </div>
            </div>

            <div className="l-unlock-copy">
              <h1>¿Recuerdas tu crédito soñado?</h1>
              <p>¿Por qué no empiezas a construirlo hoy?</p>
            </div>

            <div className="l-unlock-journey">
              <div className="step">
                <span className="node"><Icon name="check" size={18} /></span>
                <strong>Hoy</strong>
                <small>Activas tu plan</small>
              </div>
              <i className="conn" aria-hidden="true" />
              <div className="step">
                <span className="node"><Icon name="trending_up" size={18} /></span>
                <strong>En 6 meses</strong>
                <small>Tu historial crece</small>
              </div>
              <i className="conn" aria-hidden="true" />
              <div className="step goal">
                <span className="node amber"><Icon name="workspace_premium_fill" size={18} /></span>
                <strong className="amber-txt">Después</strong>
                <small>Tu sueño</small>
              </div>
            </div>
          </div>
        )}

        {/* Variant B: 158_5001-66716 — Ruta completa */}
        {variant === "route" && (
          <div className="l-unlock-stage">
            <div className="l-unlock-stack-hero">
              <div className="l-unlock-medallion" aria-hidden="true">
                <span className="inner">
                  <Icon name="lock" size={44} />
                </span>
              </div>
              <div className="peek peek-back" aria-hidden="true" />
              <div className="peek peek-mid" aria-hidden="true" />
              <div className="front-card">
                <span className="lock-box"><Icon name="lock" size={26} /></span>
                <div className="txt">
                  <strong>{lockedModuleTitle || "Tu score a fondo"}</strong>
                  <small>Disponible con tu plan</small>
                </div>
              </div>
              <span className="plus-badge">
                <Icon name="workspace_premium_fill" size={18} />
                <span>+7 módulos</span>
              </span>
            </div>

            <div className="l-unlock-copy">
              <h1>Esto es solo el comienzo</h1>
              <p>Desbloquea toda tu ruta y empieza tu historial con Startif.</p>
            </div>

            <div className="l-unlock-tiles3">
              <div>
                <Icon name="school" size={20} />
                <strong>10 módulos</strong>
                <small>completos</small>
              </div>
              <div>
                <Icon name="local_fire_department_fill" size={20} />
                <strong>Retos</strong>
                <small>cada semana</small>
              </div>
              <div>
                <Icon name="verified_user" size={20} />
                <strong>Historial</strong>
                <small>con Startif</small>
              </div>
            </div>
          </div>
        )}

        {/* Variant C: 159_5001-66773 — Cuota a cuota */}
        {variant === "ladder" && (
          <div className="l-unlock-stage">
            <div className="l-unlock-ladder-wrap">
              <span className="start-tag">Empiezas aquí</span>
              <div className="l-unlock-ladder" role="img" aria-label="Escalera de 6 cuotas">
                {([56, 84, 112, 140, 170, 204] as const).map((height, idx) => {
                  const seq = idx + 1;
                  const isGoal = seq === 6;
                  return (
                    <div key={seq} className={`col ${isGoal ? "goal" : ""}`}>
                      <div className="bar" style={{ height }}>
                        {seq === 3 && <Icon name="workspace_premium_fill" size={20} />}
                        {seq === 4 && <Icon name="local_fire_department_fill" size={20} />}
                        {seq === 6 && <Icon name="workspace_premium_fill" size={20} />}
                      </div>
                      <span className="lbl">{isGoal ? "Meta" : seq}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="l-unlock-copy">
              <h1>Tu historial,<br />cuota a cuota</h1>
              <p>Cada pago a tiempo suma rachas y medallas.</p>
            </div>

            <div className="l-unlock-pills3">
              <span><Icon name="local_fire_department_fill" size={16} />Rachas</span>
              <span><Icon name="workspace_premium_fill" size={16} />Medallas</span>
              <span><Icon name="verified_user" size={16} />Historial</span>
            </div>
          </div>
        )}

        {/* Bottom Price Note & Actions */}
        <div className="l-unlock-foot">
          <p className="price">{priceNote}</p>
          <Button variant="white" arrow href="/app/credito">
            {ctaLabel}
          </Button>
          <button type="button" className="trial-link" onClick={handleClose}>
            Seguir con la prueba gratis
          </button>
        </div>
      </div>
    </Screen>
  );
}
