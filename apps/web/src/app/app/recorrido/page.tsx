"use client";

import { useState } from "react";
import { firstName, useLuft } from "@/components/luft/shell";
import { BackButton, Button, Lufty, Screen, Segments } from "@/components/luft/ui";
import { isSettled } from "@/lib/credit";

const STORIES = 6;

/** Recorrido con datos reales de la cuenta. No inventa un puntaje, un banco ni un cupo. */
export default function WrappedPage() {
  const { user, data } = useLuft();
  const [story, setStory] = useState(0);
  const installments = data.credit?.loan?.installments ?? [];
  const paid = installments.filter(isSettled).length;
  const onTime = installments.filter((row) => isSettled(row) && row.status !== "OVERDUE").length;
  const lessons = data.learning.reduce((sum, module) => sum + module.completedLessons, 0);
  const score = data.profile.currentScore;
  const name = firstName(user.fullName);
  const slides = [
    { kicker: "Tu recorrido LUFT", title: `${name}, esto es lo que llevas.`, text: "Cada cifra sale de tu cuenta real." },
    { kicker: "Tus cuotas", title: installments.length ? `${paid} de ${installments.length}` : "Aún sin plan", text: installments.length ? `${onTime} quedaron registradas como pagadas.` : "Cuando aceptes tu crédito, tus cuotas aparecerán aquí." },
    { kicker: "Tu score", title: score != null ? String(score) : "Sin consulta", text: score != null ? "Este es el puntaje que devolvió la consulta en centrales." : "Todavía no hay un puntaje de centrales. Puedes pedirlo en Mi puntaje." },
    { kicker: "Tu escuela LUFT", title: `${lessons} lecciones`, text: data.learning.length ? data.learning.map((module) => module.title).slice(0, 3).join(" · ") : "Tus módulos aparecen cuando empiezas a aprender." },
    { kicker: "Tus logros", title: `${data.progress.badgesEarned} insignias`, text: `Nivel ${data.progress.level} · ${data.progress.title}` },
    { kicker: "Siguiente paso", title: "Tu oportunidad se decide con tu perfil", text: "No hay ofertas preaprobadas ficticias. Si una entidad aliada tiene una política vigente, la comparas en Oportunidades y autorizas qué compartes." },
  ];
  const slide = slides[story];
  return (
    <Screen blue>
      <div className="l-story">
        <div className="l-row"><BackButton href="/app" icon="close" label="Cerrar recorrido" /><div className="l-grow"><Segments total={STORIES} done={story + 1} /></div></div>
        <div className="stage" key={story}>
          <Lufty mood={story % 2 ? "wink" : "happy"} tone="white" width={140} />
          <span className="l-overline" style={{ color: "var(--l-blue-100)" }}>{slide.kicker}</span>
          <h2>{slide.title}</h2>
          <p>{slide.text}</p>
        </div>
        <div className="controls">
          {story > 0 && <Button variant="secondary" onClick={() => setStory(story - 1)}>Atrás</Button>}
          {story < STORIES - 1
            ? <Button variant="white" arrow onClick={() => setStory(story + 1)}>Siguiente</Button>
            : <Button variant="white" arrow href="/app/oportunidades">Ver oportunidades</Button>}
        </div>
      </div>
    </Screen>
  );
}
