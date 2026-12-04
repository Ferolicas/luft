"use client";

import "@/app/academia.css";
import { useState } from "react";
import { FeedbackSheet } from "@/components/luft/academia/templates";
import { Icon, Lufty } from "@/components/luft/ui";
import { money } from "@/lib/api";

/**
 * Minijuegos finales por módulo (P10 del Quiz Final).
 * Alineados visualmente con Quiz / Estimate with Slider (1193:5262),
 * Game / Budget Split (1199:5454) y Learning / Quiz Question (1784:39617).
 */
export function FinalModuleGame({
  moduleNumber,
  title,
  description,
  onComplete,
}: {
  moduleNumber: number;
  title: string;
  description: string;
  onComplete: (passed: boolean) => void;
}) {
  if (moduleNumber === 1) return <TermometroGame onComplete={onComplete} />;
  if (moduleNumber === 9) return <EmprendedorGame onComplete={onComplete} />;
  if (moduleNumber === 10) return <MaquinaTiempoGame onComplete={onComplete} />;
  return <ScenarioFinalGame moduleNumber={moduleNumber} title={title} description={description} onComplete={onComplete} />;
}

/* ───────── Módulo 1 · Termómetro de Tranquilidad (Figma: Quiz / Estimate with Slider) ───────── */
function TermometroGame({ onComplete }: { onComplete: (passed: boolean) => void }) {
  const [goalCOP, setGoalCOP] = useState(900_000);
  const [basicWeekly, setBasicWeekly] = useState(120_000);
  const [savingWeekly, setSavingWeekly] = useState(45_000);
  const [done, setDone] = useState(false);

  const weeks = Math.max(1, Math.ceil(goalCOP / Math.max(5_000, savingWeekly)));
  const months = Math.max(1, Math.round(weeks / 4));
  const healthy = savingWeekly >= 30_000 && savingWeekly <= basicWeekly;

  return (
    <>
      <div className="ac-q-head">
        <span className="ac-q-overline">RETO FINAL · 10 DE 10</span>
        <h2 className="ac-q-title">Se dañó tu celular. ¿Cuánto ahorras por semana para uno nuevo?</h2>
      </div>

      <div className="ac-word-bank" role="group" aria-label="Meta de celular">
        {[600_000, 900_000, 1_200_000].map((v) => (
          <button
            key={v}
            type="button"
            className="ac-word-chip"
            aria-pressed={goalCOP === v}
            disabled={done}
            onClick={() => setGoalCOP(v)}
          >
            Meta {money(v)}
          </button>
        ))}
      </div>

      <div style={{ textAlign: "center", padding: "8px 0" }}>
        <strong style={{ display: "block", fontSize: 34, lineHeight: "40px", fontWeight: 700, color: "#1342D3" }}>
          {weeks} semanas
        </strong>
        <span style={{ fontSize: 13, color: "#4B5870" }}>
          unos {months} {months === 1 ? "mes" : "meses"} ahorrando {money(savingWeekly)}/sem
        </span>
      </div>

      <div className="ac-sentence-card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {healthy && (
          <span className="ac-story-conseq" style={{ padding: "4px 10px", borderRadius: 999, fontSize: 12 }}>
            <Icon name="check_circle" size={14} />
            Zona sana de ahorro semanal
          </span>
        )}
        <label className="l-stack" style={{ gap: 6 }}>
          <div className="l-row between">
            <span style={{ fontSize: 13, color: "#4B5870" }}>Tu gasto semanal básico</span>
            <strong style={{ fontSize: 14, color: "#111C30" }}>{money(basicWeekly)}</strong>
          </div>
          <input className="ac-range" type="range" min={50_000} max={250_000} step={10_000} disabled={done} value={basicWeekly} onChange={(e) => setBasicWeekly(Number(e.target.value))} />
        </label>

        <label className="l-stack" style={{ gap: 6 }}>
          <div className="l-row between">
            <span style={{ fontSize: 13, color: "#4B5870" }}>Tu ahorro semanal para el colchón</span>
            <strong style={{ fontSize: 14, color: "#1342D3" }}>{money(savingWeekly)}</strong>
          </div>
          <input className="ac-range" type="range" min={10_000} max={150_000} step={5_000} disabled={done} value={savingWeekly} onChange={(e) => setSavingWeekly(Number(e.target.value))} />
          <div className="l-row between" style={{ fontSize: 11, color: "#4B5870" }}>
            <span>$10.000</span>
            <span>$80.000</span>
            <span>$150.000</span>
          </div>
        </label>
      </div>

      <div className="ac-tip-card">
        <Lufty mood="happy" tone="blue" width={40} />
        <span>Es una referencia para tu propio plan: no es un puntaje de crédito y nadie más lo ve.</span>
      </div>

      {done ? (
        <FeedbackSheet
          kind="ok"
          title="¡Plan listo sin endeudarte!"
          text={`Con ${money(savingWeekly)} a la semana llegas a ${money(goalCOP)} en ${weeks} semanas.`}
          ctaLabel="Ver resultado del reto"
          onCta={() => onComplete(true)}
        />
      ) : (
        <div style={{ marginTop: "auto", paddingTop: 12 }}>
          <button type="button" className="ac-primary-pill" onClick={() => setDone(true)}>
            {healthy ? "Confirmar mi plan de ahorro" : "Guardar mi referencia de ahorro"}
          </button>
        </div>
      )}
    </>
  );
}

/* ───────── Módulo 9 · Reto del Emprendedor (Figma: Game / Budget Split) ───────── */
function EmprendedorGame({ onComplete }: { onComplete: (passed: boolean) => void }) {
  const [ownerPay, setOwnerPay] = useState(200_000);
  const [checked, setChecked] = useState<"idle" | "ok" | "bad">("idle");
  const suppliesLeft = 300_000 - ownerPay;
  const ownerPct = Math.round((ownerPay / 300_000) * 100);
  const suppliesPct = 100 - ownerPct;

  function confirm() {
    if (suppliesLeft >= 100_000) setChecked("ok");
    else setChecked("bad");
  }

  return (
    <>
      <div className="ac-q-head">
        <span className="ac-q-overline">RETO FINAL · 10 DE 10</span>
        <h2 className="ac-q-title">¿Cuánto se paga Valeria del negocio este mes?</h2>
      </div>

      {/* Stacked Bar (Figma: 1199:5454 Stacked Bar 20px r=10) */}
      <div style={{ display: "flex", height: 20, borderRadius: 10, overflow: "hidden", background: "#E5EAF2" }}>
        <div style={{ width: `${ownerPct}%`, background: "#1342D3", transition: "width .15s ease" }} />
        <div style={{ width: `${suppliesPct}%`, background: suppliesLeft >= 100_000 ? "#35C77A" : "#DC4141", transition: "width .15s ease" }} />
      </div>

      <div className="l-row" style={{ gap: 6, fontSize: 13, fontWeight: 600, color: suppliesLeft >= 100_000 ? "#087440" : "#A92323" }}>
        <Icon name={suppliesLeft >= 100_000 ? "check_circle" : "close"} size={16} />
        <span>
          {suppliesLeft >= 100_000
            ? "Caja del negocio protegida (mínimo $100.000 para insumos)"
            : "Faltan insumos: deja al menos $100.000 en la caja del negocio"}
        </span>
      </div>

      <div className="ac-sentence-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <p style={{ fontSize: 14, lineHeight: "20px", color: "#4B5870", margin: 0 }}>
          Valeria ganó <strong style={{ color: "#111C30" }}>$300.000</strong> vendiendo postres, aparte de su salario neto ($1.859.928). Necesita dejar al menos <strong style={{ color: "#111C30" }}>$100.000</strong> en la caja del negocio.
        </p>
        <div className="l-row between">
          <div>
            <span style={{ fontSize: 12, color: "#4B5870" }}>Para Valeria</span>
            <strong style={{ display: "block", fontSize: 22, color: "#1342D3" }}>{money(ownerPay)}</strong>
          </div>
          <div style={{ textAlign: "right" }}>
            <span style={{ fontSize: 12, color: "#4B5870" }}>Queda para insumos</span>
            <strong style={{ display: "block", fontSize: 22, color: suppliesLeft >= 100_000 ? "#159B55" : "#DC4141" }}>
              {money(suppliesLeft)}
            </strong>
          </div>
        </div>
        <input
          className="ac-range"
          type="range"
          min={0}
          max={300_000}
          step={25_000}
          disabled={checked === "ok"}
          value={ownerPay}
          onChange={(e) => {
            setOwnerPay(Number(e.target.value));
            setChecked("idle");
          }}
        />
      </div>

      {checked === "idle" && (
        <div style={{ marginTop: "auto", paddingTop: 12 }}>
          <button type="button" className="ac-primary-pill" onClick={confirm}>
            Confirmar reparto
          </button>
        </div>
      )}

      {checked === "bad" && (
        <FeedbackSheet
          kind="bad"
          title="Te faltó dejar para insumos"
          text="Si dejas menos de $100.000, el negocio se queda sin capital para producir el próximo mes."
          ctaLabel="Ajustar reparto"
          onCta={() => setChecked("idle")}
        />
      )}

      {checked === "ok" && (
        <FeedbackSheet
          kind="ok"
          title="¡Así quedó el mes de Valeria!"
          text={`Caja personal: ${money(1_859_928 + ownerPay)} · Negocio protegido con ${money(suppliesLeft)} para insumos.`}
          ctaLabel="Ver resultado del reto"
          onCta={() => onComplete(true)}
        />
      )}
    </>
  );
}

/* ───────── Módulo 10 · Máquina del Tiempo (Figma: Learning / Quiz Question) ───────── */
const JUAN_STOPS = [
  { mes: "Mes 2", q: "Juan se tuerce el tobillo cargando cajas en el trabajo. ¿Qué protección lo cubre?", opts: ["La ARL (riesgos laborales)", "El SOAT", "Su fondo de cesantías"], ok: 0, why: "Los accidentes de trabajo los cubre la ARL; se avisa de inmediato a la empresa." },
  { mes: "Mes 5", q: "Le roban el celular de $1.000.000 con violencia. Su póliza tiene deducible del 30 %. ¿Cuánto pone él?", opts: ["$0", "$300.000", "$700.000"], ok: 1, why: "El deducible del 30 % son $300.000; la póliza reconoce los $700.000 restantes." },
  { mes: "Mes 8", q: "En su historia laboral falta el aporte de junio. ¿Qué le sirve para reclamarlo?", opts: ["Un pantallazo de redes sociales", "Desprendible de junio y certificado laboral", "Solo su palabra"], ok: 1, why: "El desprendible de nómina y el certificado laboral prueban el vínculo y el descuento." },
  { mes: "Mes 12", q: "Aparta $50.000 al mes para su yo del futuro. ¿Cuánto aporta en un año (sin rendimientos)?", opts: ["$500.000", "$600.000", "$1.200.000"], ok: 1, why: "$50.000 × 12 meses = $600.000 constantes en un año." },
];

function MaquinaTiempoGame({ onComplete }: { onComplete: (passed: boolean) => void }) {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [status, setStatus] = useState<"idle" | "ok" | "bad">("idle");
  const cur = JUAN_STOPS[step];

  return (
    <>
      <div className="ac-q-head">
        <span className="ac-q-overline">
          RETO FINAL · 10 DE 10 · PARADA {step + 1} DE {JUAN_STOPS.length} ({cur.mes.toUpperCase()})
        </span>
        <h2 className="ac-q-title">{cur.q}</h2>
      </div>

      <div className="ac-opt-list">
        {cur.opts.map((opt, idx) => {
          const isSel = picked === idx;
          const cls = status === "ok" && isSel ? "correct" : status === "bad" && isSel ? "wrong" : isSel ? "selected" : "";
          return (
            <button
              key={opt}
              type="button"
              className={`ac-opt-card ${cls}`}
              disabled={status === "ok"}
              onClick={() => {
                setPicked(idx);
                setStatus(idx === cur.ok ? "ok" : "bad");
              }}
            >
              <span className="ac-opt-badge">
                {cls === "correct" ? <Icon name="check" size={16} /> : cls === "wrong" ? <Icon name="close" size={16} /> : String.fromCharCode(65 + idx)}
              </span>
              <span className="l-grow">{opt}</span>
            </button>
          );
        })}
      </div>

      {status === "ok" && (
        <FeedbackSheet
          kind="ok"
          title="¡Correcto!"
          text={cur.why}
          ctaLabel={step + 1 < JUAN_STOPS.length ? "Siguiente parada" : "Ver resultado del reto"}
          onCta={() => {
            if (step + 1 < JUAN_STOPS.length) {
              setStep((s) => s + 1);
              setPicked(null);
              setStatus("idle");
            } else {
              onComplete(true);
            }
          }}
        />
      )}

      {status === "bad" && (
        <FeedbackSheet
          kind="bad"
          title="Intenta otra vez"
          text={`Piensa en qué cobertura o cálculo aplica para el ${cur.mes} de Juan.`}
          ctaLabel="Elegir otra opción"
          onCta={() => {
            setPicked(null);
            setStatus("idle");
          }}
        />
      )}
    </>
  );
}

/* ───────── Módulos 2, 3, 4, 5, 6, 7, 8, 11 · Escenarios interactivos P10 ───────── */
const SCENARIOS: Record<number, { prompt: string; options: string[]; ok: number; explain: string; hint: string }> = {
  2: {
    prompt: "Necesitas $200.000 prestados en casa para una matrícula. ¿Cuál acuerdo es un verdadero Pacto en Casa?",
    options: [
      "«Préstame y te pago cuando pueda»",
      "«Te devuelvo $50.000 cada quincena durante 4 quincenas, empezando el día 15»",
      "«Mejor no anotemos nada para no incomodarnos»",
    ],
    ok: 1,
    explain: "Un pacto claro define monto exacto, cuotas y fecha. Eso protege tanto tu plata como la relación familiar.",
    hint: "Un acuerdo sin monto ni fecha suele generar malentendidos.",
  },
  3: {
    prompt: "Caja de Arena · Tienes tu primer producto con $600.000 de cupo. ¿Qué hábito construye mejor tu historial?",
    options: [
      "Usar menos del 30 % del cupo y pagar siempre antes de la fecha límite",
      "Llenar todo el cupo cada mes y pagar solo el mínimo",
      "Pedir cuatro tarjetas nuevas la misma semana",
    ],
    ok: 0,
    explain: "Puntualidad + uso moderado (<30 %) son las señales más fuertes para un historial sano.",
    hint: "Piensa en las dos señales que más pesan en tu puntaje.",
  },
  4: {
    prompt: "La Lupa de Lufty · Te ofrecen $1.000.000 con «cuota bajita» de $115.000 por 12 meses más $120.000 de estudio. ¿Cuál es el costo real total?",
    options: [
      "$1.000.000 porque el estudio no cuenta",
      "$1.500.000 (12 cuotas de $115.000 + $120.000 de estudio)",
      "$1.120.000",
    ],
    ok: 1,
    explain: "12 × $115.000 = $1.380.000 + $120.000 = $1.500.000. Siempre mira el costo total, no solo la cuota.",
    hint: "Multiplica la cuota por los 12 meses y suma el cobro escondido.",
  },
  5: {
    prompt: "Simulacro de Estafa · Te llega un WhatsApp: «¡Crédito preaprobado por $5.000.000 sin centrales! Consigna $180.000 de póliza a este Nequi hoy». ¿Qué haces?",
    options: [
      "Consignar rápido antes de perder el cupo",
      "Bloquear y no transferir: ninguna entidad vigilada pide plata por adelantado para desembolsar",
      "Enviar foto de tu cédula por ambas caras para verificar",
    ],
    ok: 1,
    explain: "Cobrar «póliza» o «estudio» por adelantado a una cuenta personal es señal clásica de estafa.",
    hint: "Revisa las banderas rojas: urgencia + pago previo a cuenta personal.",
  },
  6: {
    prompt: "Abogado de Bolsillo · Aparece una mora de una cuenta que nunca abriste. ¿Qué debe incluir tu reclamo formal?",
    options: [
      "Solo un mensaje molesto por redes sociales",
      "Tu identificación, el hecho concreto, qué pides corregir y los soportes ante la fuente o central",
      "Pagar la deuda aunque no sea tuya para salir rápido",
    ],
    ok: 1,
    explain: "La Ley de Habeas Data respalda tu derecho de reclamo con hechos claros y respuesta en plazos legales.",
    hint: "Un reclamo efectivo lleva identificación, hechos, petición concreta y soportes.",
  },
  7: {
    prompt: "Simulador de Metas · Quieres ahorrar $1.200.000 en 6 meses, pero tu capacidad libre mensual es $150.000. ¿Qué ajuste realista haces?",
    options: [
      "Extender el plazo a 8 meses ($150.000 × 8 = $1.200.000) o ajustar la meta",
      "Pedir un gota a gota para completar",
      "Dejar de ahorrar por completo",
    ],
    ok: 0,
    explain: "Ajustar el plazo a tu capacidad real mantiene la meta alcanzable sin descuadrar tus gastos básicos.",
    hint: "Divide $1.200.000 entre tu capacidad mensual de $150.000.",
  },
  8: {
    prompt: "Tu Mejor Activo · Tienes $1.000.000 que no necesitas por 12 meses. ¿Cuál opción protege mejor frente a la inflación de forma segura?",
    options: [
      "Dejarlos en efectivo debajo del colchón",
      "Un CDT o cuenta remunerada en entidad vigilada por la Superfinanciera",
      "Un grupo de Telegram que promete duplicarlos en 15 días",
    ],
    ok: 1,
    explain: "Los vehículos vigilados con rendimiento ayudan a que tu dinero no pierda poder adquisitivo frente a la inflación.",
    hint: "Busca seguridad regulada + rendimiento real, nunca promesas mágicas.",
  },
  11: {
    prompt: "Decisión de Maestría · Vas a comprar tu primera vivienda en 2 años. ¿Cuál es el mejor orden de preparación?",
    options: [
      "Simular cuota inicial + gastos notariales, mantener uso bajo de tarjetas y revisar subsidios vigentes",
      "Endeudarte al máximo hoy para demostrar movimiento",
      "Esperar al día de la firma para preguntar por la tasa y los seguros",
    ],
    ok: 0,
    explain: "Planear cuota inicial, gastos de cierre y salud crediticia con anticipación mejora las condiciones reales.",
    hint: "La preparación patrimonial combina ahorro previo, historial limpio y costos totales claros.",
  },
};

function ScenarioFinalGame({
  moduleNumber,
  title,
  description,
  onComplete,
}: {
  moduleNumber: number;
  title: string;
  description: string;
  onComplete: (passed: boolean) => void;
}) {
  const sc = SCENARIOS[moduleNumber] ?? SCENARIOS[2];
  const [picked, setPicked] = useState<number | null>(null);
  const [status, setStatus] = useState<"idle" | "ok" | "bad">("idle");

  return (
    <>
      <div className="ac-q-head">
        <span className="ac-q-overline">RETO FINAL · 10 DE 10 · {title.toUpperCase()}</span>
        <h2 className="ac-q-title">{sc.prompt}</h2>
      </div>

      <div className="ac-tip-card">
        <Lufty mood={status === "ok" ? "happy" : "wink"} tone="blue" width={40} />
        <span>{description.slice(0, 180)}</span>
      </div>

      <div className="ac-opt-list">
        {sc.options.map((opt, idx) => {
          const isSel = picked === idx;
          const cls = status === "ok" && isSel ? "correct" : status === "bad" && isSel ? "wrong" : isSel ? "selected" : "";
          return (
            <button
              key={idx}
              type="button"
              className={`ac-opt-card ${cls}`}
              disabled={status === "ok"}
              onClick={() => {
                setPicked(idx);
                setStatus(idx === sc.ok ? "ok" : "bad");
              }}
            >
              <span className="ac-opt-badge">
                {cls === "correct" ? <Icon name="check" size={16} /> : cls === "wrong" ? <Icon name="close" size={16} /> : String.fromCharCode(65 + idx)}
              </span>
              <span className="l-grow">{opt}</span>
            </button>
          );
        })}
      </div>

      {status === "ok" && (
        <FeedbackSheet
          kind="ok"
          title="¡Reto P10 superado!"
          text={sc.explain}
          ctaLabel="Ver resultado del reto"
          onCta={() => onComplete(true)}
        />
      )}

      {status === "bad" && (
        <FeedbackSheet
          kind="bad"
          title="Lufty te orienta"
          text={sc.hint}
          ctaLabel="Intentar otra opción"
          onCta={() => {
            setPicked(null);
            setStatus("idle");
          }}
        />
      )}
    </>
  );
}
