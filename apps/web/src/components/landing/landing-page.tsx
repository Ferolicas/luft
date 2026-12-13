"use client";

import { type KeyboardEvent, type MouseEvent, useEffect, useRef, useState } from "react";
import {
  AppleStoreIcon,
  FlagAchievementIcon,
  FlameAchievementIcon,
  GooglePlayStoreIcon,
  HeroArrowIcon,
  MedalAchievementIcon,
  ShieldOutlineIcon,
  VerifiedUserShieldIcon,
} from "./icons";
import { AddIcon, BalanceIcon, ChipCheckGlyph, ShieldCheckIcon } from "./fig-icons";
import { LuftySaluda } from "./lufty-saluda";

type RouteKey = "empezando" | "crecer";

interface StepItem {
  num: string;
  title: string;
  description: string;
  image: string;
  alt: string;
}

const STEPS_BY_ROUTE: Record<RouteKey, { heading: string; steps: StepItem[] }> = {
  empezando: {
    heading: "Empiezas desde cero.\nTerminas con historial.",
    steps: [
      {
        num: "1",
        title: "Aprende lo básico",
        description: "Lecciones de 3 a 6 minutos sobre tu score, el crédito y tu plata. Sin palabras raras.",
        image: "/landing/empezando-paso-1.png",
        alt: "Pantalla de educación financiera en LUFT: tu score es tu reputación financiera",
      },
      {
        num: "2",
        title: "Ordena tus gastos",
        description: "Anota en qué se va tu plata y empieza a ver tus propios hábitos.",
        image: "/landing/empezando-paso-2.png",
        alt: "Pantalla para registrar y clasificar un nuevo gasto en LUFT",
      },
      {
        num: "3",
        title: "Solicita tu primer crédito",
        description: "Un plan de 6 cuotas que bajan cada mes. Ves las cuotas finales antes de firmar.",
        image: "/landing/empezando-paso-3.png",
        alt: "Plan de 6 cuotas decrecientes antes de firmar en LUFT",
      },
      {
        num: "4",
        title: "Paga a tiempo y sube",
        description: "Cada cuota cuenta. Al terminar, tu historial ya habla bien de ti.",
        image: "/landing/empezando-paso-4-v2.png",
        alt: "Resumen de tu plata en diciembre y progreso de pagos en LUFT",
      },
    ],
  },
  crecer: {
    heading: "Ya tienes historial.\nAhora hazlo jugar a tu favor.",
    steps: [
      {
        num: "1",
        title: "Conoce tu puntaje",
        description: "Tu score de 150 a 950, explicado. Es tu punto de partida, no un juicio.",
        image: "/landing/score-247.png",
        alt: "Diagnóstico de puntaje crediticio 247 explicado en LUFT",
      },
      {
        num: "2",
        title: "Completa tu perfil",
        description: "Trabajo, ingresos, patrimonio y documentos, a tu ritmo y en pocos minutos.",
        image: "/landing/crecer-paso-2.png",
        alt: "Pantalla de avance de perfil financiero en LUFT",
      },
      {
        num: "3",
        title: "Tu renta, sin enredos",
        description: "Revisa si debes declarar ante la DIAN y presenta tu declaración desde la app.",
        image: "/landing/crecer-paso-3.png",
        alt: "Módulo de declaración de renta sin enredos en LUFT",
      },
      {
        num: "4",
        title: "Encuentra oportunidades",
        description: "Comparamos tu perfil con lo que piden las entidades aliadas.",
        image: "/landing/crecer-paso-4.png",
        alt: "Buscador de oportunidades con entidades aliadas en LUFT",
      },
    ],
  },
};

const LUFTY_LEAD_BY_ROUTE: Record<RouteKey, string> = {
  empezando:
    "Es la voz de LUFT dentro de la app: te explica lo que no se entiende, te recuerda lo que viene y celebra cuando cumples.",
  crecer:
    "Es la voz de LUFT dentro de la app: te explica qué mueve tu puntaje, te avisa qué falta en tu perfil y celebra cada avance.",
};

const CTA_HEADING_BY_ROUTE: Record<RouteKey, string> = {
  empezando: "Tu primer escalón\nempieza hoy.",
  crecer: "Tu siguiente nivel\nempieza hoy.",
};

const FAQ_ITEMS = [
  {
    question: "¿Necesito tener historial crediticio para empezar?",
    answer:
      "No. LUFT está hecho justamente para quienes empiezan de cero: primero aprendes, luego tomas un crédito pequeño y lo pagas por escalones.",
  },
  {
    question: "¿LUFT me garantiza un crédito con un banco?",
    answer:
      "No. Comparamos tu perfil con los criterios que cada entidad publicó. No es una oferta ni una aprobación: la decisión final es de la entidad.",
  },
  {
    question: "¿Cuánto me va a costar el crédito?",
    answer:
      "Antes de firmar, la app te muestra tu plan completo con el valor de cada cuota, para que decidas con los números a la vista.",
  },
  {
    question: "¿De dónde sale mi puntaje?",
    answer:
      "De las centrales de riesgo Datacrédito y TransUnion. En la app lo ves en una escala de 150 a 950 y te explicamos qué significa para ti.",
  },
  {
    question: "¿Qué datos comparto y con quién?",
    answer:
      "Solo los que tú autorizas. Cada permiso se pide de forma explícita, nada viene marcado por defecto, y en la app puedes ver qué compartes en todo momento.",
  },
  {
    question: "¿Cuánto tiempo me toma?",
    answer:
      "Las lecciones duran de 3 a 6 minutos y completar tu perfil financiero toma pocos minutos. Avanzas a tu ritmo.",
  },
] as const;

const DESKTOP_STAIRCASE = [
  { num: 1, left: 0, height: 67.91, tone: "blue" as const },
  { num: 2, left: 104.64, height: 104.95, tone: "blue" as const },
  { num: 3, left: 209.28, height: 145.08, tone: "amber" as const, icon: "medal" as const },
  { num: 4, left: 313.92, height: 188.3, tone: "violet" as const, icon: "flame" as const },
  { num: 5, left: 418.57, height: 240.77, tone: "blue" as const },
  { num: 6, left: 523.21, height: 308.69, tone: "green" as const, icon: "flag" as const },
];

const NAV_LINKS = [
  { href: "#como-funciona", label: "Cómo funciona" },
  { href: "#escalones", label: "Escalones" },
  { href: "#tus-datos", label: "Tus datos" },
  { href: "#preguntas", label: "Preguntas" },
] as const;

function DesktopStoreBadges({ tone }: { tone: "dark" | "light" }) {
  const focusClass = tone === "light" ? " lp-focus-on-brand" : "";
  return (
    <>
      <a
        href="/empezar"
        className={`lp-store-badge-desktop lp-store-badge-desktop--${tone}${focusClass}`}
      >
        <AppleStoreIcon size={26} />
        <span className="lp-store-badge-desktop-text">
          <span className="lp-store-badge-desktop-caption">Muy pronto en</span>
          <span className="lp-store-badge-desktop-name">App Store</span>
        </span>
      </a>
      <a
        href="/empezar"
        className={`lp-store-badge-desktop lp-store-badge-desktop--${tone}${focusClass}`}
      >
        <GooglePlayStoreIcon size={26} />
        <span className="lp-store-badge-desktop-text">
          <span className="lp-store-badge-desktop-caption">Muy pronto en</span>
          <span className="lp-store-badge-desktop-name">Google Play</span>
        </span>
      </a>
    </>
  );
}

function CompactStoreBadges({ tone }: { tone: "dark" | "light" }) {
  const focusClass = tone === "light" ? " lp-focus-on-brand" : "";
  return (
    <>
      <a
        href="/empezar"
        className={`lp-store-badge-compact lp-store-badge-compact--${tone}${focusClass}`}
      >
        <AppleStoreIcon size={24} />
        <span className="lp-store-badge-compact-text">
          <span className="lp-store-badge-compact-caption">Descárgala en</span>
          <span className="lp-store-badge-compact-name">App Store</span>
        </span>
      </a>
      <a
        href="/empezar"
        className={`lp-store-badge-compact lp-store-badge-compact--${tone}${focusClass}`}
      >
        <GooglePlayStoreIcon size={24} />
        <span className="lp-store-badge-compact-text">
          <span className="lp-store-badge-compact-caption">Disponible en</span>
          <span className="lp-store-badge-compact-name">Google Play</span>
        </span>
      </a>
    </>
  );
}

function AchievementsList() {
  return (
    <div className="lp-achievements-list">
      <div className="lp-achievement-row">
        <div className="lp-achievement-icon lp-achievement-icon--amber">
          <MedalAchievementIcon color="#041B62" />
        </div>
        <div className="lp-achievement-copy">
          <span className="lp-achievement-title">Cuota 3 · Constancia</span>
          <span className="lp-achievement-sub">3 pagos seguidos a tiempo</span>
        </div>
        <span className="lp-achievement-pill">Medalla</span>
      </div>

      <div className="lp-achievement-row">
        <div className="lp-achievement-icon lp-achievement-icon--violet">
          <FlameAchievementIcon color="#FFFFFF" />
        </div>
        <div className="lp-achievement-copy">
          <span className="lp-achievement-title">Cuota 4 · Racha de 4 meses</span>
          <span className="lp-achievement-sub">4 pagos al día, sin interrupciones</span>
        </div>
        <span className="lp-achievement-pill">Racha</span>
      </div>

      <div className="lp-achievement-row">
        <div className="lp-achievement-icon lp-achievement-icon--green">
          <FlagAchievementIcon color="#041B62" />
        </div>
        <div className="lp-achievement-copy">
          <span className="lp-achievement-title">Cuota 6 · Plan completado</span>
          <span className="lp-achievement-sub">6 de 6 pagos a tiempo</span>
        </div>
        <span className="lp-achievement-pill">Medalla</span>
      </div>
    </div>
  );
}

export function LandingPage() {
  const [route, setRoute] = useState<RouteKey>("empezando");
  const [hoveredHero, setHoveredHero] = useState<RouteKey | null>(null);
  const [activeStep, setActiveStep] = useState(0);
  const [openFaq, setOpenFaq] = useState(0);

  const stepsTrackRef = useRef<HTMLDivElement | null>(null);
  const heroCardsRef = useRef<HTMLDivElement | null>(null);
  const stepsSectionRef = useRef<HTMLElement | null>(null);
  const escalonesSectionRef = useRef<HTMLElement | null>(null);
  const [heroCard, setHeroCard] = useState(0);

  /* Animaciones ligadas al scroll:
     · "Empiezas desde cero…": los celulares suben uno tras otro, del primero al último.
     · "Cada cuota a tiempo…": cada escalón crece en secuencia y al final llega Lufty arriba.
     Todo se calcula con transform/clip-path vía variables CSS (sin re-render). */
  useEffect(() => {
    const steps = stepsSectionRef.current;
    const stairs = escalonesSectionRef.current;
    const clamp = (v: number) => Math.min(1, Math.max(0, v));
    const ease = (t: number) => 1 - Math.pow(1 - t, 3);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;

    const apply = () => {
      raf = 0;
      const vh = window.innerHeight;
      if (steps) {
        const r = steps.getBoundingClientRect();
        const p = reduce ? 1 : clamp((vh * 0.92 - r.top) / (Math.min(r.height, vh) * 0.7));
        steps.querySelectorAll<HTMLElement>(".lp-step-card").forEach((card, i) => {
          const start = i * 0.18;
          card.style.setProperty("--lp-rise", String(ease(clamp((p - start) / 0.46))));
        });
      }
      if (stairs) {
        const r = stairs.getBoundingClientRect();
        const p = reduce ? 1 : clamp((vh * 0.88 - r.top) / (Math.min(r.height, vh) * 0.75));
        stairs.querySelectorAll<HTMLElement>(".lp-stair-col-desktop, .lp-stair-col-compact").forEach((col) => {
          const index = Number(col.dataset.step ?? "0");
          const start = index * 0.1;
          col.style.setProperty("--lp-grow", String(ease(clamp((p - start) / 0.34))));
        });
        stairs.style.setProperty("--lp-top", String(ease(clamp((p - 0.7) / 0.25))));
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };

    apply();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [route]);

  const desktopExpandedCard: RouteKey = hoveredHero ?? "empezando";
  const currentStepsData = STEPS_BY_ROUTE[route];

  const selectRoute = (nextRoute: RouteKey) => {
    setRoute(nextRoute);
    setActiveStep(0);
    // En mobile la ruta activa va primero en el carrusel del hero.
    // El orden cambia al re-renderizar: se vuelve al inicio cuando ya está reordenado.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      heroCardsRef.current?.scrollTo({ left: 0, behavior: "instant" as ScrollBehavior });
    }));
    setHeroCard(0);
    if (stepsTrackRef.current) {
      stepsTrackRef.current.scrollTo({ left: 0, behavior: "instant" as ScrollBehavior });
    }
  };

  const scrollToStepsSection = () => {
    const target = document.getElementById("como-funciona");
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleHeroCardClick = (cardRoute: RouteKey) => {
    if (typeof window !== "undefined" && window.innerWidth < 1024 && route !== cardRoute) {
      selectRoute(cardRoute);
    }
  };

  const handleHeroButtonClick = (event: MouseEvent<HTMLAnchorElement>, cardRoute: RouteKey) => {
    event.preventDefault();
    event.stopPropagation();
    if (typeof window !== "undefined" && window.innerWidth < 1024 && route !== cardRoute) {
      selectRoute(cardRoute);
      return;
    }
    selectRoute(cardRoute);
    scrollToStepsSection();
  };

  const handleHeroScroll = () => {
    const track = heroCardsRef.current;
    if (!track || window.innerWidth >= 768) return;
    const card = track.querySelector<HTMLElement>(".lp-route-card");
    const step = (card?.offsetWidth ?? 300) + 12;
    const next = Math.min(1, Math.max(0, Math.round(track.scrollLeft / step)));
    if (next !== heroCard) setHeroCard(next);
  };

  const scrollToStepIndex = (index: number) => {
    const track = stepsTrackRef.current;
    if (!track) return;
    const cards = track.querySelectorAll<HTMLElement>(".lp-step-card");
    const target = cards[index];
    if (!target) return;
    const padLeft = parseFloat(getComputedStyle(track).paddingLeft) || 0;
    track.scrollTo({ left: Math.max(0, target.offsetLeft - padLeft), behavior: "smooth" });
    setActiveStep(index);
  };

  const handleCarouselScroll = () => {
    const track = stepsTrackRef.current;
    if (!track) return;
    const cards = track.querySelectorAll<HTMLElement>(".lp-step-card");
    if (cards.length === 0) return;
    const padLeft = parseFloat(getComputedStyle(track).paddingLeft) || 0;
    const currentLeft = track.scrollLeft + padLeft;
    let closest = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    cards.forEach((card, idx) => {
      const dist = Math.abs(card.offsetLeft - currentLeft);
      if (dist < bestDist) {
        bestDist = dist;
        closest = idx;
      }
    });
    if (closest !== activeStep) {
      setActiveStep(closest);
    }
  };

  const handleCarouselKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      scrollToStepIndex(Math.min(3, activeStep + 1));
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      scrollToStepIndex(Math.max(0, activeStep - 1));
    }
  };

  return (
    <div className="lp-root">
      {/* ====================================================================
          1. HEADER
          ==================================================================== */}
      <header className="lp-header">
        <div className="lp-header-inner">
          <a href="#" className="lp-logo-link" aria-label="LUFT Inicio">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/landing/logo-azul.svg" alt="" className="lp-logo-img" width={357} height={93} />
          </a>

          <nav className="lp-header-nav" aria-label="Navegación principal">
            {NAV_LINKS.map((item) => (
              <a key={item.href} href={item.href} className="lp-nav-link">
                {item.label}
              </a>
            ))}
          </nav>

          <a href="/login" className="lp-btn-primary lp-only-desktop">
            Ingresar
          </a>
          <a href="#descarga" className="lp-btn-primary lp-only-compact">
            <span className="lp-btn-label-desktop">Descargar la app</span>
            <span className="lp-btn-label-mobile">Descargar</span>
          </a>
        </div>
      </header>

      <main>
        {/* ==================================================================
            2. HERO
            ================================================================== */}
        <section className="lp-hero-section">
          <div className="lp-hero-inner">
            <div className="lp-hero-headline-row">
              <h1 className="lp-hero-h1">
                Tu historial crediticio,{" "}
                <br className="lp-only-compact" />
                <span className="lp-hero-h1-accent">paso a paso.</span>
              </h1>
              <p className="lp-hero-lead">
                Aprende, paga a tiempo y sube de nivel hasta que estés listo para pedir crédito en un banco. ¿Por dónde empiezas?
              </p>
            </div>

            <div className="lp-hero-cards-wrap">
            <p className="lp-hero-cards-label">Elige tu ruta</p>
            <div
              ref={heroCardsRef}
              className="lp-hero-cards"
              onMouseLeave={() => setHoveredHero(null)}
              onScroll={handleHeroScroll}
            >
              {/* Ruta 1: Estoy empezando */}
              <article
                className={[
                  "lp-route-card",
                  "lp-route-card--empezando",
                  desktopExpandedCard === "empezando" ? "is-desktop-expanded" : "is-desktop-compact",
                  route === "empezando" ? "is-route-active" : "is-route-inactive",
                ].join(" ")}
                onMouseEnter={() => setHoveredHero("empezando")}
                onClick={() => handleHeroCardClick("empezando")}
              >
                <div className="lp-route-card-content">
                  <div className="lp-route-card-text">
                    <h2 className="lp-route-card-title">
                      Estoy
                      <br />
                      empezando
                    </h2>
                    <p className="lp-route-card-desc">
                      ¿Sin historial? Lecciones cortas y un primer crédito que pagas en escalones.
                    </p>
                  </div>
                  <a
                    href="#como-funciona"
                    className="lp-route-btn lp-focus-on-brand"
                    onFocus={() => setHoveredHero("empezando")}
                    onBlur={() => setHoveredHero(null)}
                    onClick={(event) => handleHeroButtonClick(event, "empezando")}
                  >
                    <span>Ver cómo empiezo</span>
                    <HeroArrowIcon />
                  </a>
                </div>

                <figure className="lp-hero-phone" aria-hidden="true">
                  <div className="lp-hero-phone-screen lp-hero-phone-screen--empezando">
                    <img
                      src="/landing/hero-empezando-v2.png"
                      alt=""
                      className="lp-hero-phone-img lp-hero-phone-img--empezando-desktop"
                      loading="eager"
                      decoding="sync"
                    />
                  </div>
                </figure>
              </article>

              {/* Ruta 2: Quiero crecer */}
              <article
                className={[
                  "lp-route-card",
                  "lp-route-card--crecer",
                  desktopExpandedCard === "crecer" ? "is-desktop-expanded" : "is-desktop-compact",
                  route === "crecer" ? "is-route-active" : "is-route-inactive",
                ].join(" ")}
                onMouseEnter={() => setHoveredHero("crecer")}
                onClick={() => handleHeroCardClick("crecer")}
              >
                <div className="lp-route-card-content">
                  <div className="lp-route-card-text">
                    <h2 className="lp-route-card-title">
                      Quiero <br className="lp-only-compact" />
                      crecer
                    </h2>
                    <p className="lp-route-card-desc">
                      ¿Ya tienes historial? Conoce tu puntaje, completa tu perfil y prepárate para pedir crédito en bancos.
                    </p>
                  </div>
                  <a
                    href="#como-funciona"
                    className="lp-route-btn lp-focus-on-brand"
                    onFocus={() => setHoveredHero("crecer")}
                    onBlur={() => setHoveredHero(null)}
                    onClick={(event) => handleHeroButtonClick(event, "crecer")}
                  >
                    <span>Ver cómo subirlo</span>
                    <HeroArrowIcon />
                  </a>
                </div>

                <figure className="lp-hero-phone" aria-hidden="true">
                  <div className="lp-hero-phone-screen">
                    <img
                      src="/landing/score-247.png"
                      alt=""
                      className="lp-hero-phone-img"
                      loading="eager"
                      decoding="sync"
                    />
                  </div>
                </figure>
              </article>
            </div>

            <div className="lp-hero-dots" aria-hidden="true">
              <span className={`lp-hero-dot${heroCard === 0 ? " is-active" : ""}`} />
              <span className={`lp-hero-dot${heroCard === 1 ? " is-active" : ""}`} />
            </div>
            </div>

            <div className="lp-hero-bottom">
              <div className="lp-store-row lp-only-desktop">
                <DesktopStoreBadges tone="dark" />
              </div>
              <div className="lp-store-row lp-only-compact">
                <CompactStoreBadges tone="dark" />
              </div>

              <div className="lp-trust-note">
                <ShieldOutlineIcon className="lp-only-desktop" />
                <VerifiedUserShieldIcon className="lp-trust-shield-compact lp-only-compact" />
                <span>Tu puntaje, con datos de Datacrédito y TransUnion</span>
              </div>
            </div>
          </div>
        </section>

        {/* ==================================================================
            3. CÓMO FUNCIONA
            ================================================================== */}
        <section id="como-funciona" ref={stepsSectionRef} className="lp-steps-section">
          <div className="lp-steps-inner">
            <div className="lp-steps-header">
              <h2 className="lp-steps-h2">{currentStepsData.heading}</h2>

              <div className="lp-segmented" role="group" aria-label="Selector de ruta">
                <button
                  type="button"
                  className={`lp-segment-btn${route === "empezando" ? " is-active" : ""}`}
                  aria-pressed={route === "empezando"}
                  onClick={() => selectRoute("empezando")}
                >
                  Estoy empezando
                </button>
                <button
                  type="button"
                  className={`lp-segment-btn${route === "crecer" ? " is-active" : ""}`}
                  aria-pressed={route === "crecer"}
                  onClick={() => selectRoute("crecer")}
                >
                  Quiero crecer
                </button>
              </div>
            </div>

            <div
              ref={stepsTrackRef}
              className="lp-steps-track"
              tabIndex={0}
              role="region"
              aria-label="Pasos de la ruta"
              onScroll={handleCarouselScroll}
              onKeyDown={handleCarouselKeyDown}
            >
              {currentStepsData.steps.map((step, index) => (
                <article
                  key={`${route}-${step.num}`}
                  className={`lp-step-card lp-step-card--${index + 1}`}
                >
                  <div className="lp-step-phone">
                    <div className="lp-step-phone-screen">
                      <img
                        src={step.image}
                        alt={step.alt}
                        className="lp-step-phone-img"
                        loading="lazy"
                      />
                    </div>
                  </div>
                  <div className="lp-step-copy">
                    <div className="lp-step-title-row">
                      <span className="lp-step-num">{step.num}</span>
                      <h3 className="lp-step-title">{step.title}</h3>
                    </div>
                    <p className="lp-step-desc">{step.description}</p>
                  </div>
                </article>
              ))}
            </div>

            <div className="lp-steps-dots" aria-label="Posición del carrusel">
              {[0, 1, 2, 3].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`lp-step-dot${activeStep === idx ? " is-active" : ""}`}
                  aria-label={`Ir al paso ${idx + 1}`}
                  aria-current={activeStep === idx ? "true" : undefined}
                  onClick={() => scrollToStepIndex(idx)}
                />
              ))}
            </div>
          </div>
        </section>

        {/* ==================================================================
            4. ESCALONES
            ================================================================== */}
        <section id="escalones" ref={escalonesSectionRef} className="lp-escalones-section">
          <div className="lp-escalones-inner">
            {/* Desktop 2-column composition */}
            <div className="lp-escalones-desktop">
              <div className="lp-escalones-left">
                <h2 className="lp-escalones-h2">{"Cada cuota a tiempo\nes un escalón."}</h2>
                <p className="lp-escalones-lead">
                  Tu primer crédito es una escalera de 6 meses. Subes uno cada vez que pagas, y en el camino ganas rachas y medallas.
                </p>

                <AchievementsList />

                <p className="lp-escalones-summary">
                  <span className="lp-escalones-summary-num">2</span>
                  <span className="lp-escalones-summary-bold"> medallas y 1 racha</span> en tu plan de ejemplo
                </p>
              </div>

              <div className="lp-escalones-right" aria-hidden="true">
                <div className="lp-meta-pill">
                  <FlagAchievementIcon color="#087440" size={18} />
                  <span>Meta</span>
                </div>

                <div className="lp-staircase-desktop">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/landing/lufty-celebra-blanco.svg" alt="" className="lp-perched-lufty" />

                  {DESKTOP_STAIRCASE.map((bar) => (
                    <div
                      key={bar.num}
                      className="lp-stair-col-desktop"
                      data-step={bar.num - 1}
                      style={{ left: `${bar.left}px`, height: `${bar.height}px` }}
                    >
                      <div className={`lp-stair-bar lp-stair-bar--${bar.tone}`}>
                        {bar.icon === "medal" ? (
                          <div className="lp-stair-badge">
                            <MedalAchievementIcon color="#96630B" />
                          </div>
                        ) : bar.icon === "flame" ? (
                          <div className="lp-stair-badge">
                            <FlameAchievementIcon color="#492FB1" size={20} />
                          </div>
                        ) : bar.icon === "flag" ? (
                          <div className="lp-stair-badge">
                            <FlagAchievementIcon color="#087440" />
                          </div>
                        ) : null}
                      </div>
                      <span className="lp-stair-label-desktop">Cuota {bar.num}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Tablet & Mobile auto-layout composition */}
            <div className="lp-escalones-compact">
              <div className="lp-escalones-compact-header">
                <h2 className="lp-escalones-h2">{"Cada cuota a tiempo\nes un escalón."}</h2>
                <p className="lp-escalones-lead">
                  Tu primer crédito es una escalera de 6 meses. Subes uno cada vez que pagas, y en el camino ganas rachas y medallas.
                </p>
              </div>

              <div className="lp-staircase-compact" aria-hidden="true">
                {DESKTOP_STAIRCASE.map((bar) => (
                  <div key={bar.num} className="lp-stair-col-compact" data-step={bar.num - 1}>
                    <div
                      className={`lp-stair-bar-compact lp-stair-bar-compact--${bar.num} lp-stair-bar--${bar.tone}`}
                    >
                      {bar.icon === "medal" ? (
                        <div className="lp-stair-badge">
                          <MedalAchievementIcon color="#96630B" />
                        </div>
                      ) : bar.icon === "flame" ? (
                        <div className="lp-stair-badge">
                          <FlameAchievementIcon color="#492FB1" size={20} />
                        </div>
                      ) : bar.icon === "flag" ? (
                        <div className="lp-stair-badge">
                          <FlagAchievementIcon color="#087440" />
                        </div>
                      ) : null}
                    </div>
                    <span className="lp-stair-label-compact">
                      <span className="lp-stair-label-full">Cuota </span>
                      {bar.num}
                    </span>
                  </div>
                ))}
              </div>

              <AchievementsList />

              <p className="lp-escalones-summary">
                <span className="lp-escalones-summary-num">2</span>
                <span className="lp-escalones-summary-bold"> medallas y 1 racha</span> en tu plan de ejemplo
              </p>
            </div>
          </div>
        </section>

        {/* ==================================================================
            5. LUFTY
            ================================================================== */}
        <section className="lp-lufty-section">
          <div className="lp-lufty-inner">
            <div className="lp-lufty-visual">
              <figure className="lp-phone lp-phone--back">
                <div className="lp-phone-screen">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/landing/lufty-progreso-v2.png"
                    alt="Progreso en LUFT con rachas, nivel e insignias"
                    loading="lazy"
                  />
                </div>
              </figure>

              <figure className="lp-phone lp-phone--front">
                <div className="lp-phone-screen">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/landing/lufty-inicio-v2.png"
                    alt="Inicio de LUFT con los tips diarios de Lufty y tu ruta"
                    loading="lazy"
                  />
                </div>
              </figure>

              <div className="lp-lufty-bubble lp-lufty-bubble--top">
                <p>Usa menos del 30 % de tu cupo. Mantener su uso bajo muestra que manejas bien tu crédito.</p>
              </div>

              <div className="lp-lufty-bubble lp-lufty-bubble--bottom">
                <p>Muchos empiezan aquí. Te mostraré cómo subirlo paso a paso.</p>
              </div>
            </div>

            <div className="lp-lufty-copy">
              <LuftySaluda className="lp-lufty-saluda" />

              <h2 className="lp-lufty-h2">{"Lufty va contigo\ntodo el camino."}</h2>
              <p className="lp-lufty-lead">
                <span className="lp-only-wide">{LUFTY_LEAD_BY_ROUTE.empezando}</span>
                <span className="lp-only-compact">{LUFTY_LEAD_BY_ROUTE[route]}</span>
              </p>

              <dl className="lp-lufty-dl">
                <div className="lp-lufty-dl-row">
                  <dt className="lp-lufty-dt">Tips para tus finanzas</dt>
                  <dd className="lp-lufty-dd">Consejos para manejar tu plata, siempre actualizados.</dd>
                </div>
                <div className="lp-lufty-dl-row">
                  <dt className="lp-lufty-dt">Rachas y medallas</dt>
                  <dd className="lp-lufty-dd">Tu constancia se ve: mantén tu racha y gana medallas.</dd>
                </div>
                <div className="lp-lufty-dl-row">
                  <dt className="lp-lufty-dt">Tu recorrido en resumen</dt>
                  <dd className="lp-lufty-dd">Un recuento de tus cuotas, tu score, tus cursos y tus logros.</dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        {/* ==================================================================
            6. TUS DATOS
            ================================================================== */}
        <section id="tus-datos" className="lp-datos-section">
          <div className="lp-datos-card">
            <div className="lp-datos-header">
              <ShieldCheckIcon className="lp-datos-shield" />
              <h2 className="lp-datos-h2">{"Tus datos son tuyos.\nTus decisiones también."}</h2>
            </div>

            <div className="lp-datos-grid">
              <article className="lp-datos-item">
                <div className="lp-datos-illustration" aria-hidden="true">
                  <div className="lp-datos-sources">
                    <span className="lp-chip-source">
                      <span className="lp-chip-source-icon">
                        <ChipCheckGlyph />
                      </span>
                      <span>Datacrédito</span>
                    </span>
                    <span className="lp-chip-source">
                      <span className="lp-chip-source-icon">
                        <ChipCheckGlyph />
                      </span>
                      <span>TransUnion</span>
                    </span>
                  </div>
                </div>
                <h3 className="lp-datos-h3">Puntaje con fuentes reales</h3>
                <p className="lp-datos-desc">
                  Consultamos tu historial en<br className="lp-br-keep" /> Datacrédito y TransUnion para que<br className="lp-br-keep" /> conozcas tu situación crediticia y<br className="lp-br-keep" /> comprendas mejor tu puntaje.
                </p>
              </article>

              <article className="lp-datos-item">
                <div className="lp-datos-illustration" aria-hidden="true">
                  <div className="lp-permission-box">
                    <span className="lp-permission-label">Compartir mi perfil</span>
                    <span className="lp-switch-off">
                      <span className="lp-switch-knob" />
                    </span>
                  </div>
                </div>
                <h3 className="lp-datos-h3">Tú tienes el control</h3>
                <p className="lp-datos-desc">
                  Cada autorización se pide de forma<br className="lp-br-keep" /> explícita y nunca viene marcada por<br className="lp-br-keep" /> defecto. Siempre puedes ver qué<br className="lp-br-keep" /> compartes.
                </p>
              </article>

              <article className="lp-datos-item">
                <div className="lp-datos-illustration" aria-hidden="true">
                  <div className="lp-match-box">
                    <div className="lp-match-text">
                      <span className="lp-match-label">Cumples 2 de 3 criterios</span>
                      <span className="lp-match-bars">
                        <span className="lp-match-bar is-on" />
                        <span className="lp-match-bar is-on" />
                        <span className="lp-match-bar" />
                      </span>
                    </div>
                    <span className="lp-match-icon">
                      <BalanceIcon />
                    </span>
                  </div>
                </div>
                <h3 className="lp-datos-h3">Conoce tus posibilidades</h3>
                <p className="lp-datos-desc">
                  Comparamos tu perfil con los<br className="lp-br-keep" /> criterios de distintas entidades<br className="lp-br-keep" /> financieras para ayudarte a explorar<br className="lp-br-keep" /> tus opciones.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* ==================================================================
            7. PREGUNTAS FRECUENTES
            ================================================================== */}
        <section id="preguntas" className="lp-faq-section">
          <div className="lp-faq-inner">
            <div className="lp-faq-header">
              <h2 className="lp-faq-h2">Preguntas frecuentes</h2>
              <p className="lp-faq-sub">Lo que más nos preguntan antes de empezar. ¿No ves tu duda? Escríbenos.</p>
            </div>

            <div className="lp-faq-panel">
              <div className="lp-faq-list">
                {FAQ_ITEMS.map((item, index) => {
                  const isOpen = openFaq === index;
                  return (
                    <div key={item.question} className={`lp-faq-item${isOpen ? " is-open" : ""}`}>
                      <button
                        type="button"
                        className="lp-faq-trigger"
                        aria-expanded={isOpen}
                        aria-controls={`lp-faq-answer-${index}`}
                        onClick={() => setOpenFaq(isOpen ? -1 : index)}
                      >
                        <span className="lp-faq-question">{item.question}</span>
                        <span className="lp-faq-toggle" aria-hidden="true">
                          <AddIcon className="lp-faq-toggle-plus" />
                          <span className="lp-faq-toggle-minus" />
                        </span>
                      </button>
                      <div id={`lp-faq-answer-${index}`} className="lp-faq-answer-wrap" role="region">
                        <div className="lp-faq-answer-inner">
                          <p className="lp-faq-answer">{item.answer}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="lp-faq-art" aria-hidden="true">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/landing/faq-bento-tall.svg" alt="" className="lp-faq-art-img lp-faq-art-img--tall" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/landing/faq-bento-wide.svg" alt="" className="lp-faq-art-img lp-faq-art-img--wide" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/landing/faq-bento-compact.svg" alt="" className="lp-faq-art-img lp-faq-art-img--compact" />
              </div>
            </div>
          </div>
        </section>

        {/* ==================================================================
            8. DESCARGA (BOTTOM CTA)
            ================================================================== */}
        <section id="descarga" className="lp-cta-section">
          <div className="lp-cta-banner">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/landing/lufty-salta-blanco.svg" alt="" className="lp-cta-lufty" aria-hidden="true" />

            <h2 className="lp-cta-h2">
              <span className="lp-only-wide">{CTA_HEADING_BY_ROUTE.crecer}</span>
              <span className="lp-only-compact">{CTA_HEADING_BY_ROUTE[route]}</span>
            </h2>

            <p className="lp-cta-lead lp-only-desktop">LUFT llega pronto a App Store y Google Play.</p>
            <p className="lp-cta-lead lp-only-compact">Descarga LUFT en App Store y Google Play.</p>

            <div className="lp-cta-stores lp-only-desktop">
              <DesktopStoreBadges tone="light" />
            </div>
            <div className="lp-cta-stores lp-only-compact">
              <CompactStoreBadges tone="light" />
            </div>
          </div>
        </section>
      </main>

      {/* ====================================================================
          9. FOOTER
          ==================================================================== */}
      <footer className="lp-footer">
        <div className="lp-footer-inner">
          <div className="lp-footer-top">
            <div className="lp-footer-brand">
              <a href="#" className="lp-logo-link" aria-label="LUFT Inicio">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/landing/logo-blanco.svg" alt="" className="lp-footer-logo" width={357} height={93} />
              </a>
              <p className="lp-footer-tagline">
                Tu historial crediticio, paso a paso. Aprende, paga a tiempo y sube de nivel.
              </p>
              <div className="lp-footer-stores">
                <CompactStoreBadges tone="light" />
              </div>
            </div>

            <nav className="lp-footer-columns" aria-label="Navegación pie de página">
              <div className="lp-footer-col">
                <p className="lp-footer-col-title">Producto</p>
                <a href="#como-funciona" className="lp-footer-link">Cómo funciona</a>
                <a href="#escalones" className="lp-footer-link">Escalones</a>
                <a href="#preguntas" className="lp-footer-link">Preguntas frecuentes</a>
              </div>
              <div className="lp-footer-col">
                <p className="lp-footer-col-title">Confianza</p>
                <a href="#tus-datos" className="lp-footer-link">Tus datos</a>
                <a href="/legal/privacidad" className="lp-footer-link">Privacidad</a>
                <a href="/legal/terminos" className="lp-footer-link">Términos y condiciones</a>
              </div>
              <div className="lp-footer-col">
                <p className="lp-footer-col-title">Ayuda</p>
                <a href="mailto:soporte@luft.com.co" className="lp-footer-link">Escríbenos</a>
                <a href="#preguntas" className="lp-footer-link">Centro de ayuda</a>
                <a href="#descarga" className="lp-footer-link">Descarga la app</a>
              </div>
            </nav>
          </div>

          <hr className="lp-footer-divider" />

          <div className="lp-footer-bottom">
            <div className="lp-footer-legal">
              <p>© 2026 LUFT · Información legal y de la entidad: pendiente de publicar.</p>
              <p>Las cifras de las pantallas son ejemplos ilustrativos. Tus cuotas y tu puntaje dependen de tu caso.</p>
            </div>
            <div className="lp-footer-legal-links">
              <a href="/legal/terminos" className="lp-footer-legal-link">Términos</a>
              <a href="/legal/privacidad" className="lp-footer-legal-link">Privacidad</a>
              <a href="/legal/privacidad" className="lp-footer-legal-link">Cookies</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
