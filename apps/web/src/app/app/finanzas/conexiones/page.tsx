"use client";

import Link from "next/link";
import { useState } from "react";
import { useLuft } from "@/components/luft/shell";
import { Alert, Button, Card, Checkbox, Chip, Field, Header, Icon, Lufty, Screen, Spark } from "@/components/luft/ui";
import { ConfirmSheet, ConsentBox, Facts, PageState, StatusChip } from "@/components/luft/v2/kit";
import { ApiError } from "@/lib/api";
import { errorCode, fmtDate, send, useAction, useResource } from "@/lib/v2/api";
import { CONNECTION, CONNECTION_OPEN as OPEN } from "@/lib/v2/labels";
import type { OpenFinanceConnection, OpenFinanceView } from "@/lib/v2/types";

const QUICK_BANKS = ["Bancolombia", "Davivienda", "BBVA", "Banco de Bogotá", "Nequi"];

type Step = "status" | "step1" | "step2" | "done";

export default function ConnectionsPage() {
  const { notify } = useLuft();
  const resource = useResource<OpenFinanceView>("/luft/open-finance");
  const [step, setStep] = useState<Step>("status");
  const [selected, setSelected] = useState<string[]>([]);
  const [institution, setInstitution] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [showFullConsent, setShowFullConsent] = useState(false);
  const [showOtherBank, setShowOtherBank] = useState(false);
  const [revoking, setRevoking] = useState<OpenFinanceConnection | null>(null);
  const [savedEntity, setSavedEntity] = useState("");
  const [doneExpiresAt, setDoneExpiresAt] = useState("");
  const action = useAction();
  const data = resource.data;

  if (!data) {
    return <PageState title="Open Finance" back="/app/finanzas" failure={resource.failure} onRetry={resource.reload} label="Revisando tus conexiones…" />;
  }

  const toggle = (code: string) =>
    setSelected((prev) => (prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code]));

  const active = data.connections.filter((connection) => OPEN.includes(connection.status));
  const past = data.connections.filter((connection) => !OPEN.includes(connection.status));

  const authorize = () =>
    action.run(async () => {
      try {
        const result = await send<{ redirectUrl?: string }>("POST", "/luft/open-finance/connections", {
          accepted: true,
          version: data.consent.version,
          scopes: selected,
          ...(institution.trim().length >= 2 ? { institution: institution.trim() } : {}),
        });
        if (result.redirectUrl) {
          window.location.assign(result.redirectUrl);
          return;
        }
      } catch (cause) {
        if (!(cause instanceof ApiError) || errorCode(cause) !== "configuration_required") throw cause;
      }
      setSavedEntity(institution.trim() || "tu entidad");
      setDoneExpiresAt(new Date(Date.now() + data.consent.days * 86_400_000).toISOString());
      setAccepted(false);
      await resource.reload();
      setStep("done");
    });

  const revoke = () =>
    action.run(async () => {
      const next = await send<OpenFinanceView & { providerRevoked: boolean }>(
        "POST",
        `/luft/open-finance/connections/${revoking!.id}/revoke`,
      );
      resource.setData(next);
      setRevoking(null);
      notify("Autorización revocada.");
    });

  if (step === "done") {
    return (
      <Screen blue>
        <div className="v2-of-done">
          <div style={{ position: "relative", display: "grid", placeItems: "center", paddingTop: 12 }}>
            <Lufty mood="wink" tone="white" width={128} motion="cheer" />
            <Spark size={18} style={{ position: "absolute", left: "16%", top: 18, color: "var(--l-amber-300)" }} />
            <Spark size={16} style={{ position: "absolute", right: "14%", top: 24, color: "var(--l-amber-300)" }} />
            <Spark size={12} style={{ position: "absolute", right: "18%", bottom: 10, color: "var(--l-amber-300)" }} />
          </div>
          <div className="l-center l-stack" style={{ gap: 8 }}>
            <h1 style={{ fontSize: 28, lineHeight: "34px", fontWeight: 700 }}>¡Autorización lista!</h1>
            <p style={{ fontSize: 15, lineHeight: "21px", color: "var(--l-blue-50)", maxWidth: 320 }}>
              Guardamos tu autorización con {savedEntity}.{" "}
              {data.available
                ? "Ya puedes continuar con la lectura de tus cuentas."
                : "No leeremos ninguna cuenta hasta que la conexión esté habilitada."}
            </p>
          </div>
          <div className="v2-of-glass">
            <div className="v2-of-tl">
              <div>
                <span className="dot done"><Icon name="check" size={14} /></span>
                <div>
                  <strong>Autorización registrada</strong>
                  <small>Hoy · {data.consent.days} días, revocable</small>
                </div>
              </div>
              <div>
                <span className="dot wait"><Icon name="schedule" size={14} /></span>
                <div>
                  <strong>Habilitamos la conexión</strong>
                  <small>{data.available ? "Conexión habilitada." : "Te avisaremos cuando esté lista."}</small>
                </div>
              </div>
              <div>
                <span className="dot" />
                <div>
                  <strong>Primera lectura de tus datos</strong>
                  <small>Solo después de habilitarla.</small>
                </div>
              </div>
            </div>
            <hr style={{ border: 0, height: 1, background: "rgba(255,255,255,.16)", margin: "4px 0" }} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <small style={{ display: "block", fontSize: 12, color: "var(--l-blue-100)" }}>Datos</small>
                <strong style={{ fontSize: 14, fontWeight: 600 }}>{selected.length} tipos · solo lectura</strong>
              </div>
              <div>
                <small style={{ display: "block", fontSize: 12, color: "var(--l-blue-100)" }}>Vigencia</small>
                <strong style={{ fontSize: 14, fontWeight: 600 }}>Hasta {fmtDate(doneExpiresAt)}</strong>
              </div>
            </div>
          </div>
          <div className="l-stack" style={{ gap: 12, marginTop: "auto", width: "100%" }}>
            <Button variant="white" onClick={() => setStep("status")}>
              Volver a Open Finance
            </Button>
            <p style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 12, color: "var(--l-blue-100)" }}>
              <Icon name="lock" size={14} />Puedes revocarla cuando quieras en Privacidad
            </p>
          </div>
        </div>
      </Screen>
    );
  }

  if (step === "step1") {
    return (
      <Screen className="v2-wide">
        <Header
          back
          onBack={() => setStep("status")}
          title="Autorizar una conexión"
          subtitle="Paso 1 de 2 · Elige tu entidad"
        />
        <div className="l-body">
          <Card>
            <div className="l-stack" style={{ gap: 6 }}>
              <strong style={{ fontSize: 16, fontWeight: 600 }}>¿Dónde tienes tus cuentas?</strong>
              <span className="l-small l-row" style={{ gap: 6 }}><Icon name="lock" size={14} />Autorizarás en el sitio seguro de tu entidad.</span>
            </div>
            <div className="v2-of-banks" role="radiogroup" aria-label="Entidad financiera">
              {QUICK_BANKS.map((bank) => {
                const isSel = institution === bank;
                return (
                  <button
                    key={bank}
                    type="button"
                    role="radio"
                    aria-checked={isSel}
                    className={`v2-of-bank ${isSel ? "on" : ""}`}
                    onClick={() => { setInstitution(bank); setShowOtherBank(false); }}
                  >
                    <span className="radio" aria-hidden="true" />
                    <span>{bank}</span>
                  </button>
                );
              })}
            </div>
            {!showOtherBank ? (
              <button type="button" className="l-row" style={{ gap: 6, color: "var(--l-blue-500)", fontSize: 14, fontWeight: 500, justifySelf: "start" }} onClick={() => setShowOtherBank(true)}>
                <Icon name="search" size={16} />Buscar otra entidad
              </button>
            ) : (
              <Field label="Buscar otra entidad">
                <input
                  value={institution}
                  maxLength={120}
                  placeholder="Ej.: Banco de Occidente, Lulo Bank…"
                  onChange={(event) => setInstitution(event.target.value)}
                  autoFocus
                />
              </Field>
            )}
          </Card>

          <Card>
            <fieldset className="v2-group">
              <legend>Qué podrá leer LUFT</legend>
              <p className="l-small">Elige explícitamente qué información autorizas.</p>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                {data.scopes.map((scope) => {
                  const checked = selected.includes(scope.code);
                  return (
                    <button
                      key={scope.code}
                      type="button"
                      aria-pressed={checked}
                      onClick={() => toggle(scope.code)}
                      className={`v2-of-scope ${checked ? "on" : ""}`}
                    >
                      <span className="l-icon-box sm"><Icon name={checked ? "check_circle" : "account_balance"} size={16} /></span>
                      <span>{scope.label}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "10px 12px", borderRadius: 12, background: "var(--l-n-100)", fontSize: 12, color: "var(--l-n-600)" }}>
              <Icon name="lock" size={16} />
              <span>Solo lectura: LUFT no puede mover tu dinero ni hacer pagos.</span>
            </div>
          </Card>

          <Button
            disabled={selected.length === 0 || institution.trim().length < 2}
            onClick={() => setStep("step2")}
          >
            Continuar
          </Button>
        </div>
      </Screen>
    );
  }

  if (step === "step2") {
    const selectedScopes = data.scopes.filter((scope) => selected.includes(scope.code));
    return (
      <Screen className="v2-wide">
        <Header
          back
          onBack={() => setStep("step1")}
          title="Revisa y autoriza"
          subtitle="Paso 2 de 2 · Confirma y autoriza"
        />
        <div className="l-body">
          <Card>
            <div className="l-row between">
              <div className="l-row" style={{ gap: 12 }}>
                <span className="l-icon-box"><Icon name="account_balance" size={20} /></span>
                <div>
                  <strong style={{ display: "block", fontSize: 16 }}>{institution.trim()}</strong>
                  <p className="l-small">Por {data.consent.days} días · revocable</p>
                </div>
              </div>
              <button type="button" className="l-link-button" onClick={() => setStep("step1")}>
                Cambiar
              </button>
            </div>
            <hr className="l-divider" />
            <div className="l-stack" style={{ gap: 10 }}>
              <strong style={{ fontSize: 14 }}>LUFT podrá leer</strong>
              <div className="l-stack" style={{ gap: 8 }}>
                {selectedScopes.map((scope) => (
                  <div key={scope.code} className="l-row" style={{ gap: 10, padding: "10px 12px", borderRadius: 14, background: "var(--l-n-50)" }}>
                    <span className="l-icon-box sm"><Icon name="check_circle" size={16} /></span>
                    <span style={{ fontSize: 14, fontWeight: 500 }}>{scope.label}</span>
                  </div>
                ))}
              </div>
              <p className="l-small">No podemos mover tu dinero ni hacer pagos desde tus cuentas.</p>
            </div>
          </Card>

          <Card>
            <div className="l-row between">
              <span className="l-overline">Texto de la autorización</span>
              <span className="l-small">Versión {data.consent.version}</span>
            </div>
            {showFullConsent ? (
              <ConsentBox text={data.consent.text} />
            ) : (
              <p className="l-small" style={{ lineHeight: 1.5 }}>
                {data.consent.text.slice(0, 180)}
                {data.consent.text.length > 180 ? "…" : ""}
              </p>
            )}
            <button
              type="button"
              className="l-link-button"
              style={{ justifySelf: "start", paddingLeft: 0 }}
              onClick={() => setShowFullConsent((prev) => !prev)}
            >
              {showFullConsent ? "Ocultar texto completo" : "Leer texto completo"}
            </button>
          </Card>

          <Card style={accepted ? { border: "1.5px solid var(--l-blue-400)", background: "var(--l-blue-50)" } : undefined}>
            <Checkbox checked={accepted} onChange={setAccepted}>
              <strong style={{ display: "block", fontSize: 14, marginBottom: 2 }}>Acepto la autorización</strong>
              <span className="l-small">Autorizo a LUFT a leer mis datos de {institution.trim()} durante {data.consent.days} días. Puedo revocarla cuando quiera.</span>
            </Checkbox>
          </Card>

          {action.failure && <Alert>{action.failure}</Alert>}
          <Button disabled={!accepted || action.busy} onClick={authorize}>
            {action.busy ? "Registrando…" : "Autorizar conexión"}
          </Button>
        </div>
      </Screen>
    );
  }

  return (
    <Screen className="v2-wide">
      <Header back="/app/finanzas" title="Open Finance" subtitle="Tu información, bajo tu control." />
      <div className="l-body">
        {active.length > 0 ? (
          <div className="l-stack">
            {active.map((connection) => {
              const [tone, label] = CONNECTION[connection.status];
              return (
                <Card key={connection.id}>
                  <div className="v2-card-head">
                    <div className="l-row">
                      <span className="l-icon-box violet"><Icon name="account_balance" /></span>
                      <div>
                        <h3>{connection.institution ?? "Entidad por elegir"}</h3>
                        <p className="l-small">Solo lectura · {connection.scopes.length} tipos de datos</p>
                      </div>
                    </div>
                    <StatusChip tone={tone}>{data.available ? label : "En espera"}</StatusChip>
                  </div>
                  <div className="l-stack" style={{ gap: 8 }}>
                    <div className="l-row">
                      <Icon name="check_circle" size={18} />
                      <span className="l-small">
                        <strong>Autorización registrada:</strong> {fmtDate(connection.requestedAt)}
                      </span>
                    </div>
                    <div className="l-row">
                      <Icon name="schedule" size={18} />
                      <span className="l-small">
                        <strong>Habilitamos la conexión:</strong>{" "}
                        {data.available ? "Conexión habilitada." : "Te avisaremos cuando esté lista."}
                      </span>
                    </div>
                    <div className="l-row">
                      <Icon name="lock" size={18} />
                      <span className="l-small">
                        <strong>Primera lectura de tus datos:</strong>{" "}
                        {connection.lastSyncAt
                          ? `Última lectura el ${fmtDate(connection.lastSyncAt)}.`
                          : "Solo después de habilitarla. Hoy no hemos leído ninguna cuenta."}
                      </span>
                    </div>
                  </div>
                  <Facts
                    columns={3}
                    rows
                    items={[
                      { label: "Comparte", value: `${connection.scopes.length} tipos de datos` },
                      {
                        label: "Vigencia",
                        value: connection.expiresAt ? `Hasta el ${fmtDate(connection.expiresAt)}` : `${data.consent.days} días`,
                      },
                      { label: "Acceso", value: "Solo lectura" },
                    ]}
                  />
                  <div className="v2-wrap">
                    {connection.scopes.map((scope) => (
                      <Chip key={scope.code}>{scope.label}</Chip>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="v2-mini danger"
                    onClick={() => setRevoking(connection)}
                  >
                    Revocar autorización
                  </button>
                </Card>
              );
            })}
            <Button variant="secondary" icon="add" onClick={() => { setSelected([]); setInstitution(""); setAccepted(false); setStep("step1"); }}>
              Autorizar otra conexión
            </Button>
          </div>
        ) : (
          <div className="l-stack" style={{ gap: 20 }}>
            <Card>
              <div className="l-row" style={{ gap: 12 }}>
                <span className="l-icon-box" style={{ width: 44, height: 44, borderRadius: 14 }}><Icon name="sync" size={22} /></span>
                <div className="l-grow">
                  <strong style={{ display: "block", fontSize: 17, fontWeight: 700 }}>Conecta tus cuentas</strong>
                  <Chip tone={data.available ? "green" : ""}>{data.available ? "Disponible" : "Próximamente"}</Chip>
                </div>
              </div>
              <p className="l-muted" style={{ lineHeight: "20px" }}>
                Con tu permiso y a través de un proveedor regulado, LUFT entiende mejor tu realidad financiera para ofrecerte opciones a tu medida.
              </p>
              <div className="v2-of-tiles3">
                <div><span className="l-icon-box sm"><Icon name="payments" size={16} /></span><strong>Tus ingresos</strong></div>
                <div><span className="l-icon-box sm"><Icon name="receipt_long" size={16} /></span><strong>Pagos recurrentes</strong></div>
                <div><span className="l-icon-box sm"><Icon name="balance" size={16} /></span><strong>Capacidad de pago</strong></div>
              </div>
              {!data.available && (
                <div style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "12px 14px", borderRadius: 14, background: "var(--l-blue-50)", color: "var(--l-blue-600)", fontSize: 13 }}>
                  <Icon name="info" size={16} />
                  <span>Puedes dejar tu autorización lista hoy. No leeremos ninguna cuenta hasta que la conexión esté habilitada.</span>
                </div>
              )}
            </Card>

            <section className="l-stack">
              <div className="l-section-title"><h2>Así funciona</h2></div>
              <Card>
                <div className="v2-step-list">
                  <div>
                    <span className="num">1</span>
                    <div>
                      <strong>Eliges tu entidad y revisas qué compartes</strong>
                      <p className="l-small">LUFT solo recibe la información que autorices.</p>
                    </div>
                  </div>
                  <div>
                    <span className="num">2</span>
                    <div>
                      <strong>Autorizas en el sitio de tu entidad</strong>
                      <p className="l-small">Nunca te pediremos tus claves bancarias.</p>
                    </div>
                  </div>
                  <div>
                    <span className="num">3</span>
                    <div>
                      <strong>La autorización dura {data.consent.days} días</strong>
                      <p className="l-small">Puedes revocarla antes, cuando quieras, desde Privacidad.</p>
                    </div>
                  </div>
                </div>
              </Card>
            </section>

            <p className="l-fine">
              Gestiona todas tus autorizaciones en <Link className="l-link" href="/app/perfil/privacidad">Privacidad</Link>.
            </p>
            <Button onClick={() => { setSelected([]); setInstitution(""); setAccepted(false); setStep("step1"); }}>
              Autorizar una conexión
            </Button>
          </div>
        )}

        {past.length > 0 && (
          <Card>
            <div className="v2-card-head">
              <h3>Historial de autorizaciones</h3>
            </div>
            <div className="l-stack">
              {past.map((connection) => {
                const [tone, label] = CONNECTION[connection.status];
                return (
                  <div className="v2-member" key={connection.id}>
                    <div className="l-row between">
                      <strong style={{ fontWeight: 500 }}>{connection.institution ?? "Entidad"}</strong>
                      <StatusChip tone={tone}>{label}</StatusChip>
                    </div>
                    <span className="l-small">
                      Solicitada el {fmtDate(connection.requestedAt)}
                      {connection.revokedAt ? ` · revocada el ${fmtDate(connection.revokedAt)}` : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        <p className="l-fine">
          Gestiona todas tus autorizaciones en <Link className="l-link" href="/app/perfil/privacidad">Privacidad</Link>.
        </p>
      </div>

      {revoking && (
        <ConfirmSheet
          title="¿Revocar esta autorización?"
          confirm="Sí, revocar"
          danger
          busy={action.busy}
          failure={action.failure}
          onClose={() => setRevoking(null)}
          onConfirm={revoke}
        >
          <p>
            Dejaremos de leer la información de {revoking.institution ?? "esta conexión"} y la solicitud queda cerrada. Puedes autorizar de nuevo cuando quieras.
          </p>
        </ConfirmSheet>
      )}
    </Screen>
  );
}
