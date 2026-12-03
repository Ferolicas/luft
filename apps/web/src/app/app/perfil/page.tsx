"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { initials, useLuft } from "@/components/luft/shell";
import { Button, Card, Header, Icon, Screen, Segments, type IconName } from "@/components/luft/ui";
import { STAGE_ORDER } from "@/components/luft/v2";
import { api } from "@/lib/api";
import { isYouthGoal } from "@/lib/experience";

const STAFF = ["COMMERCIAL", "LEGAL", "SUPPORT", "COLLECTIONS", "RISK", "FINANCE", "SUPERADMIN"];

function RowCard({ href, icon, title, text }: { href: string; icon: IconName; title: string; text: string }) {
  return (
    <Link href={href} className="l-card-row">
      <span className="l-icon-box"><Icon name={icon} size={20} /></span>
      <span className="l-grow">
        <strong>{title}</strong>
        <small>{text}</small>
      </span>
      <Icon name="chevron_right" size={20} />
    </Link>
  );
}

export default function ProfilePage() {
  const { user, data } = useLuft();
  const router = useRouter();
  const isYouth = isYouthGoal(data.journey.classification?.goal) || data.route?.categoryCode === "JOVEN";
  const { percent, completed } = data.journey;
  const route = data.route;
  const stagePos = route ? Math.max(0, STAGE_ORDER.findIndex((s) => s.key === route.visibleStage.key)) : 0;
  const routePct = route?.progressPercent ?? 0;
  const since = (user as { createdAt?: string }).createdAt;

  // Progreso general para LUFT Jóvenes (lecciones + racha + insignias)
  const totalLessons = data.learning.reduce((sum, m) => sum + (Array.isArray(m.lessons) ? m.lessons.length : 0), 0);
  const doneLessons = data.learning.reduce((sum, m) => sum + m.completedLessons, 0);
  const youthPct = totalLessons > 0 ? Math.min(100, Math.round((doneLessons / totalLessons) * 100)) : 0;
  const youthSegments = Math.min(4, Math.round((youthPct / 100) * 4));

  async function logout() {
    await api("/auth/logout", { method: "POST" }).catch(() => undefined);
    router.push("/login");
  }

  return (
    <Screen className="d-profile">
      <Header>
        <div className="l-greeting">
          <span className="l-avatar lg">{initials(user.fullName)}</span>
          <span className="l-grow">
            <strong>{user.fullName}</strong>
            <small>{since ? `Miembro desde ${new Date(since).toLocaleDateString("es-CO", { month: "long", year: "numeric" })}` : `@${user.username}`}</small>
          </span>
        </div>
      </Header>

      <div className="l-body tabbed">
        {isYouth ? (
          <>
            <Card>
              <div className="l-row between">
                <span className="l-muted" style={{ fontWeight: 500 }}>Tu progreso en LUFT</span>
                <strong style={{ fontSize: 24, fontWeight: 700 }}>{youthPct}%</strong>
              </div>
              <Segments total={4} done={youthSegments} />
              <p className="l-muted">Avanza a tu ritmo y fortalece tus hábitos financieros paso a paso.</p>
              <Button href="/app/progreso" arrow>Continuar mi progreso</Button>
            </Card>

            <div className="l-profile-col">
              <div className="l-section-title"><h2 style={{ fontSize: 16 }}>Mi cuenta</h2></div>
              <div className="l-card-list">
                <RowCard href="/app/perfil/cuenta" icon="person" title="Datos personales" text="Nombre, documento y contacto" />
                <RowCard href="/app/perfil/cuenta#seguridad" icon="lock" title="Seguridad y acceso" text="Clave, biometría y dispositivos" />
                <RowCard href="/app/pqr" icon="help" title="Ayuda y soporte" text={data.openPqr ? `${data.openPqr} solicitud${data.openPqr === 1 ? "" : "es"} en curso` : "Preguntas frecuentes y chat"} />
                {STAFF.includes(user.role) && <RowCard href="/admin" icon="bar_chart" title="Operación" text="Panel interno del equipo" />}
              </div>
            </div>

            <div className="l-profile-logout">
              <Button variant="secondary" icon="logout" onClick={logout}>Cerrar sesión</Button>
            </div>
          </>
        ) : (
          <>
            <Card>
              <div className="l-row between">
                <span className="l-muted" style={{ fontWeight: 500 }}>Tu perfil financiero</span>
                <strong style={{ fontSize: 24, fontWeight: 700 }}>{percent}%</strong>
              </div>
              <Segments total={4} done={completed} />
              <p className="l-muted">Suma información que hoy no aparece en tu historial: arriendo, seguridad social, ingresos y patrimonio.</p>
              <Button href="/app/perfil/financiero" arrow>{percent === 0 ? "Completar mi perfil" : "Actualizar información"}</Button>
            </Card>

            <nav className="l-quick3" aria-label="Accesos rápidos de perfil">
              <Link href="/app/finanzas">
                <span className="ico"><Icon name="credit_card" size={24} /></span>
                <span>Mis finanzas</span>
              </Link>
              <Link href="/app/proyectos">
                <span className="ico"><Icon name="bookmark" size={24} /></span>
                <span>Mis proyectos</span>
              </Link>
              <Link href="/app/credito">
                <span className="ico"><Icon name="account_balance_wallet" size={24} /></span>
                <span>Mi crédito</span>
              </Link>
            </nav>

            <div className="l-profile-col">
              <div className="l-section-title"><h2 style={{ fontSize: 16 }}>Tu camino al crédito</h2></div>
              <div className="l-card-list">
                <Link href="/app/ruta" className="l-card" style={{ padding: 16, gap: 12, textDecoration: "none", color: "inherit", borderRadius: 20 }}>
                  <div className="l-row" style={{ gap: 12 }}>
                    <span className="l-icon-box" style={{ width: 44, height: 44, borderRadius: 12 }}>
                      <Icon name="flag" size={22} />
                    </span>
                    <span className="l-grow">
                      <strong style={{ display: "block", fontSize: 16, fontWeight: 600 }}>Mi ruta</strong>
                      <small className="l-small">
                        Etapa {stagePos + 1} de {STAGE_ORDER.length} · {route?.visibleStage.title ?? "Conócete"}
                      </small>
                    </span>
                    <strong style={{ fontSize: 14, color: "var(--l-blue-500)" }}>{routePct}%</strong>
                    <span style={{ color: "var(--l-n-600)", display: "inline-flex" }}><Icon name="chevron_right" size={20} /></span>
                  </div>
                  <div className="v2-route-segs" role="progressbar" aria-label={`Progreso en Mi ruta: ${routePct}%`} aria-valuenow={routePct} aria-valuemin={0} aria-valuemax={100}>
                    {STAGE_ORDER.map((stage, index) => {
                      const fill = index < stagePos ? 100 : index === stagePos ? Math.max(8, Math.min(100, routePct)) : 0;
                      return (
                        <span key={stage.key} className={`seg ${index === stagePos ? "active" : ""}`}>
                          <i style={{ width: `${fill}%` }} />
                        </span>
                      );
                    })}
                  </div>
                </Link>
                <RowCard href="/app/puntaje" icon="speed" title="Mi puntaje" text="Tu punto de partida y su evolución" />
                <RowCard href="/app/oportunidades" icon="trending_up" title="Oportunidades" text="Productos que encajan con tu perfil" />
              </div>

              <div className="l-section-title"><h2 style={{ fontSize: 16 }}>Más servicios</h2></div>
              <div className="l-card-list">
                <RowCard href="/app/familia" icon="group" title="LUFT Familia" text="Hogar, metas y aportes" />
                <RowCard href="/app/renta" icon="receipt_long" title="Declaración de renta" text="Año gravable 2026 · Hazla tú mismo" />
                <RowCard href="/app/formalizacion" icon="storefront" title="Formalización" text="Diagnóstico y declaración asistida" />
              </div>
            </div>

            <div className="l-profile-col">
              <div className="l-section-title"><h2 style={{ fontSize: 16 }}>Mi cuenta</h2></div>
              <div className="l-card-list">
                <RowCard href="/app/perfil/cuenta" icon="person" title="Datos personales" text="Nombre, documento y contacto" />
                <RowCard href="/app/perfil/cuenta#seguridad" icon="lock" title="Seguridad y acceso" text="Clave, biometría y dispositivos" />
                <RowCard href="/app/perfil/privacidad" icon="verified_user" title="Privacidad" text="Autorizaciones y habeas data" />
              </div>

              <div className="l-section-title"><h2 style={{ fontSize: 16 }}>Ayuda</h2></div>
              <div className="l-card-list">
                <RowCard
                  href="/app/pqr"
                  icon="help"
                  title="Ayuda y PQR"
                  text={data.openPqr ? `${data.openPqr} solicitud${data.openPqr === 1 ? "" : "es"} en curso` : "Peticiones, quejas y reclamos"}
                />
                {STAFF.includes(user.role) && <RowCard href="/admin" icon="bar_chart" title="Operación" text="Panel interno del equipo" />}
              </div>
            </div>

            <div className="l-profile-logout">
              <Button variant="secondary" icon="logout" onClick={logout}>Cerrar sesión</Button>
            </div>
          </>
        )}
      </div>
    </Screen>
  );
}
