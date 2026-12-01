"use client";

import Link from "next/link";
import { useState } from "react";
import { useLuft } from "@/components/luft/shell";
import { Alert, Button, Card, Celebration, Checkbox, Chip, Field, Header, Icon, Screen, Tip } from "@/components/luft/ui";
import { ConfirmSheet, ConsentBox, Facts, PageState, StatusChip } from "@/components/luft/v2/kit";
import { ApiError } from "@/lib/api";
import { errorCode, fmtDate, send, useAction, useResource } from "@/lib/v2/api";
import { CONNECTION, CONNECTION_OPEN as OPEN } from "@/lib/v2/labels";
import type { OpenFinanceConnection, OpenFinanceView } from "@/lib/v2/types";

const QUICK_BANKS = ["Bancolombia", "Nequi", "Davivienda", "Banco de Bogotá", "Nu"];

type Step = "status" | "step1" | "step2" | "done";

export default function ConnectionsPage() {
  const { notify } = useLuft();
  const resource = useResource<OpenFinanceView>("/luft/open-finance");
  const [step, setStep] = useState<Step>("status");
  const [selected, setSelected] = useState<string[]>([]);
  const [institution, setInstitution] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [showFullConsent, setShowFullConsent] = useState(false);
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
      <Celebration
        badge="Autorización registrada"
        title="¡Autorización lista!"
        text={`Guardamos tu autorización con ${savedEntity}. ${
          data.available
            ? "Ya puedes continuar con la lectura de tus cuentas."
            : "No leeremos ninguna cuenta hasta que la conexión esté habilitada."
        }`}
        stats={[
          { label: "Datos", value: `${selected.length} tipos · solo lectura`, icon: "visibility" },
          { label: "Vigencia", value: `Hasta ${fmtDate(doneExpiresAt)}`, icon: "calendar_today" },
        ]}
        next={{
          label: "Primera lectura de tus datos",
          text: "Solo después de habilitarla. Puedes revocarla cuando quieras en Privacidad.",
          icon: "lock",
        }}
      >
        <Button variant="white" onClick={() => setStep("status")}>
          Entendido
        </Button>
      </Celebration>
    );
  }

  if (step === "step1") {
    return (
      <Screen className="v2-wide">
        <Header
          back
          onBack={() => setStep("status")}
          progress={50}
          step="Paso 1 de 2 · Elige tu entidad"
          title="Autorizar una conexión"
          subtitle="Autorizarás en el sitio seguro de tu entidad."
        />
        <div className="l-body">
          <Card>
            <div className="l-stack" style={{ gap: 8 }}>
              <strong style={{ fontWeight: 500 }}>¿Dónde tienes tus cuentas?</strong>
              <div className="v2-wrap">
                {QUICK_BANKS.map((bank) => (
                  <button
                    key={bank}
                    type="button"
                    className={`l-choice ${institution === bank ? "on" : ""}`}
                    onClick={() => setInstitution(bank)}
                  >
                    {bank}
                  </button>
                ))}
              </div>
              <Field label="Buscar otra entidad">
                <input
                  value={institution}
                  maxLength={120}
                  placeholder="Ej.: Banco de Occidente, Lulo Bank…"
                  onChange={(event) => setInstitution(event.target.value)}
                />
              </Field>
            </div>
          </Card>

          <Card>
            <fieldset className="v2-group">
              <legend>Qué podrá leer LUFT</legend>
              <p className="l-small">Elige explícitamente qué información autorizas. Ninguna opción viene marcada por defecto.</p>
              <div className="l-stack" style={{ gap: 10 }}>
                {data.scopes.map((scope) => (
                  <Checkbox
                    key={scope.code}
                    row
                    checked={selected.includes(scope.code)}
                    onChange={() => toggle(scope.code)}
                  >
                    {scope.label}
                  </Checkbox>
                ))}
              </div>
            </fieldset>
            <Tip icon="lock" title="Solo lectura">
              LUFT no puede mover tu dinero ni hacer pagos desde tus cuentas.
            </Tip>
          </Card>

          <Button
            arrow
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
          progress={100}
          step="Paso 2 de 2 · Confirma y autoriza"
          title="Revisa y autoriza"
          subtitle="Tu información, bajo tu control."
        />
        <div className="l-body">
          <Card>
            <div className="l-row between">
              <div>
                <strong>{institution.trim()}</strong>
                <p className="l-small">Por {data.consent.days} días · revocable</p>
              </div>
              <button type="button" className="l-link-button" onClick={() => setStep("step1")}>
                Cambiar
              </button>
            </div>
            <hr className="l-divider" />
            <div className="l-stack" style={{ gap: 8 }}>
              <span className="l-overline">LUFT podrá leer</span>
              <ul className="l-checks">
                {selectedScopes.map((scope) => (
                  <li key={scope.code}>
                    <Icon name="check_circle" />
                    {scope.label}
                  </li>
                ))}
              </ul>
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
              onClick={() => setShowFullConsent((prev) => !prev)}
            >
              {showFullConsent ? "Ocultar texto completo" : "Leer texto completo"}
            </button>
            <hr className="l-divider" />
            <Checkbox checked={accepted} onChange={setAccepted}>
              Leí y acepto esta autorización (versión {data.consent.version}).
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
          <div className="v2-cols even">
            <div className="v2-main">
              <Card>
                <div className="v2-card-head">
                  <div className="l-row">
                    <span className="l-icon-box violet"><Icon name="sync" /></span>
                    <div>
                      <h3>Conecta tus cuentas</h3>
                      <p className="l-small">Lectura autorizada con proveedor regulado</p>
                    </div>
                  </div>
                  <Chip tone={data.available ? "green" : ""}>{data.available ? "Disponible" : "Próximamente"}</Chip>
                </div>
                <p className="l-muted">
                  Con tu permiso y a través de un proveedor regulado, LUFT entiende mejor tu realidad financiera para ofrecerte opciones a tu medida.
                </p>
                <div className="v2-wrap">
                  <Chip>Tus ingresos</Chip>
                  <Chip>Pagos recurrentes</Chip>
                  <Chip>Capacidad de pago</Chip>
                </div>
                {!data.available && (
                  <p className="l-small">
                    Puedes dejar tu autorización lista hoy. No leeremos ninguna cuenta hasta que la conexión esté habilitada.
                  </p>
                )}
                <Button arrow onClick={() => { setSelected([]); setInstitution(""); setAccepted(false); setStep("step1"); }}>
                  Autorizar una conexión
                </Button>
              </Card>
            </div>

            <aside className="v2-side">
              <Card>
                <div className="v2-card-head">
                  <h3>Así funciona</h3>
                </div>
                <div className="l-stack">
                  <div className="l-row">
                    <span className="v2-credit-row" style={{ padding: 0 }}><span className="n">1</span></span>
                    <div>
                      <strong style={{ fontSize: 14 }}>Eliges tu entidad y revisas qué compartes</strong>
                      <p className="l-small">LUFT solo recibe la información que autorices.</p>
                    </div>
                  </div>
                  <div className="l-row">
                    <span className="v2-credit-row" style={{ padding: 0 }}><span className="n">2</span></span>
                    <div>
                      <strong style={{ fontSize: 14 }}>Autorizas en el sitio de tu entidad</strong>
                      <p className="l-small">Nunca te pediremos tus claves bancarias.</p>
                    </div>
                  </div>
                  <div className="l-row">
                    <span className="v2-credit-row" style={{ padding: 0 }}><span className="n">3</span></span>
                    <div>
                      <strong style={{ fontSize: 14 }}>La autorización dura {data.consent.days} días</strong>
                      <p className="l-small">Puedes revocarla antes, cuando quieras, desde Privacidad.</p>
                    </div>
                  </div>
                </div>
              </Card>
            </aside>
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
