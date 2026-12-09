"use client";

import { useEffect, useRef, useState } from "react";
import { api, errorMessage, money as cop } from "@/lib/api";
import { DOCUMENT_TYPES, type DocumentType } from "@/lib/experience";
import {
  calculateAgeYears,
  formatBirthDateInput,
  MAX_YOUTH_AGE,
  MIN_ADULT_AGE,
  parseBirthDate,
  pendingClassification,
} from "@/lib/journey";
import type { PlansData } from "@/lib/types";
import { Alert, Button, Card, Field, Header, Icon, Lufty, OptionCard, Screen, Segmented, Spark } from "./ui";

export interface CreatorIdentity {
  fullName: string;
  birthDate?: string;
  documentType?: DocumentType;
  document?: string;
}

interface MemberDraft {
  fullName: string;
  birthDate: string;
  documentType: DocumentType;
  document: string;
  contact: string;
  chosenGoal: "START" | "IMPROVE_SCORE";
}

type PaymentMethod = "PSE" | "NEQUI" | "DEBIT";
type SetupPhase = "routes" | "members" | "name" | "payment" | "ready";

const AUTHORIZATION_VERSION = "2026-11-22";
const AUTHORIZATION_TEXT =
  "Acepto de manera previa, expresa e informada participar en este hogar LUFT. Entiendo que mi cuenta, mi expediente, mi perfil, mi puntaje, mis productos y mi matching son míos e independientes, que solo se compartirán con el hogar las métricas que yo autorice una por una, y que puedo cambiar esos permisos o salir del hogar cuando quiera. El responsable del tratamiento es Tureporte S.A.S.";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function emptyMember(): MemberDraft {
  return {
    fullName: "",
    birthDate: "",
    documentType: "CC",
    document: "",
    contact: "",
    chosenGoal: "START",
  };
}

function firstWord(name: string) {
  return name.trim().split(/\s+/)[0] || "";
}

function defaultHouseholdName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `Familia ${parts[parts.length - 1]}`;
  return "";
}

function formatDocumentDisplay(doc?: string) {
  const digits = String(doc ?? "").replace(/\D/g, "");
  if (!digits) return "";
  return new Intl.NumberFormat("es-CO").format(Number(digits));
}

function formatSpanishList(names: string[]) {
  const clean = names.filter(Boolean);
  if (clean.length === 0) return "Tus invitados";
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) return `${clean[0]} y ${clean[1]}`;
  return `${clean.slice(0, -1).join(", ")} y ${clean[clean.length - 1]}`;
}

function isValidContact(raw: string) {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.includes("@")) return EMAIL_RE.test(trimmed);
  const digits = trimmed.replace(/\D/g, "");
  return /^3\d{9}$/.test(digits) || /^573\d{9}$/.test(digits);
}

export function FamilySetupWizard({
  creator,
  stepOffset = 3,
  totalSteps = 7,
  onBackFromStart,
  onComplete,
}: {
  creator: CreatorIdentity;
  stepOffset?: number;
  totalSteps?: number;
  onBackFromStart: () => void;
  onComplete: () => void;
}) {
  const [phase, setPhase] = useState<SetupPhase>("routes");
  const [seats, setSeats] = useState(3);
  const [pricePerSeatCOP, setPricePerSeatCOP] = useState(600_000);
  const [seatIndex, setSeatIndex] = useState(0);
  const [creatorBirthDate, setCreatorBirthDate] = useState(
    creator.birthDate ? formatBirthDateInput(creator.birthDate) : "",
  );
  const [selfGoal, setSelfGoal] = useState<"START" | "IMPROVE_SCORE">("IMPROVE_SCORE");
  const [members, setMembers] = useState<MemberDraft[]>(() => [emptyMember(), emptyMember(), emptyMember(), emptyMember()]);
  const [householdName, setHouseholdName] = useState(() => defaultHouseholdName(creator.fullName));
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [expandAuth, setExpandAuth] = useState(false);
  const [nameTouchedError, setNameTouchedError] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("PSE");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [resendNotice, setResendNotice] = useState("");

  const birthHydrated = useRef(Boolean(creator.birthDate));
  const nameHydrated = useRef(Boolean(creator.fullName));

  useEffect(() => {
    if (creator.birthDate && !birthHydrated.current) {
      birthHydrated.current = true;
      setCreatorBirthDate(formatBirthDateInput(creator.birthDate));
    }
  }, [creator.birthDate]);

  useEffect(() => {
    if (creator.fullName && !nameHydrated.current) {
      nameHydrated.current = true;
      setHouseholdName(defaultHouseholdName(creator.fullName));
    }
  }, [creator.fullName]);

  useEffect(() => {
    api<PlansData>("/luft/plans")
      .then((res) => {
        const fam = res.plans.find((p) => p.code === "FAMILIA") ?? res.plans.find((p) => p.code === "DUO");
        if (fam?.basePriceCOP) setPricePerSeatCOP(fam.basePriceCOP);
      })
      .catch(() => undefined);
  }, []);

  const creatorBirthIso = parseBirthDate(creatorBirthDate);
  const creatorAge = creatorBirthIso ? calculateAgeYears(creatorBirthIso) : null;
  const creatorOverYouth = creatorAge !== null && creatorAge > MAX_YOUTH_AGE;

  useEffect(() => {
    if (creatorOverYouth && selfGoal === "START") {
      setSelfGoal("IMPROVE_SCORE");
    }
  }, [creatorOverYouth, selfGoal]);

  const totalCOP = seats * pricePerSeatCOP;
  const activeMembers = members.slice(0, seats - 1);

  const stepNumber =
    phase === "routes"
      ? stepOffset + 1
      : phase === "members"
        ? stepOffset + 2
        : phase === "name"
          ? stepOffset + 3
          : stepOffset + 4;
  const progress = Math.min(100, (stepNumber / totalSteps) * 100);

  function updateMember(idx: number, patch: Partial<MemberDraft>) {
    setMembers((prev) => {
      const copy = [...prev];
      const next = { ...copy[idx], ...patch };
      const iso = parseBirthDate(next.birthDate);
      const age = iso ? calculateAgeYears(iso) : null;
      if (age !== null && age > MAX_YOUTH_AGE && next.chosenGoal === "START") {
        next.chosenGoal = "IMPROVE_SCORE";
      }
      copy[idx] = next;
      return copy;
    });
  }

  function validateCurrentSeat(): boolean {
    setError("");
    if (seatIndex === 0) {
      if (!creatorBirthIso) {
        setError("Ingresa tu fecha de nacimiento en formato DD/MM/AAAA.");
        return false;
      }
      if (creatorAge !== null && creatorAge < MIN_ADULT_AGE) {
        setError("Debes tener al menos 18 años para crear un hogar en LUFT.");
        return false;
      }
      if (creatorOverYouth && selfGoal === "START") {
        setSelfGoal("IMPROVE_SCORE");
      }
      return true;
    }
    const member = members[seatIndex - 1];
    if (member.fullName.trim().length < 3) {
      setError("Escribe el nombre completo de la persona que usará esta ruta.");
      return false;
    }
    const iso = parseBirthDate(member.birthDate);
    if (!iso) {
      setError("Ingresa una fecha de nacimiento válida (DD/MM/AAAA).");
      return false;
    }
    const age = calculateAgeYears(iso);
    if (age < MIN_ADULT_AGE) {
      setError("Cada integrante con ruta debe tener al menos 18 años.");
      return false;
    }
    const docDigits = member.document.replace(/\D/g, "");
    if (!/^\d{6,12}$/.test(docDigits)) {
      setError("Ingresa un número de documento válido (6 a 12 dígitos).");
      return false;
    }
    if (!isValidContact(member.contact)) {
      setError("Escribe un celular colombiano de 10 dígitos o un correo electrónico válido.");
      return false;
    }
    if (age > MAX_YOUTH_AGE && member.chosenGoal === "START") {
      updateMember(seatIndex - 1, { chosenGoal: "IMPROVE_SCORE" });
    }
    return true;
  }

  function nextSeatOrStep() {
    if (!validateCurrentSeat()) return;
    if (seatIndex < seats - 1) {
      setSeatIndex(seatIndex + 1);
    } else {
      setPhase("name");
    }
  }

  function continueToPayment() {
    setError("");
    if (householdName.trim().length < 2 || !consentAccepted) {
      setNameTouchedError(true);
      return;
    }
    setNameTouchedError(false);
    setPhase("payment");
  }

  async function submitHouseholdPayment() {
    setBusy(true);
    setError("");
    try {
      const savedClass = pendingClassification();
      await api("/luft/classification", {
        method: "PUT",
        body: JSON.stringify({
          goal: selfGoal,
          creditExperience: "NONE",
          familyTarget: savedClass.familyTarget,
          birthDate: creatorBirthIso ?? undefined,
        }),
      });
      await api("/luft/subscription", {
        method: "POST",
        body: JSON.stringify({
          planCode: seats === 2 ? "DUO" : "FAMILIA",
          seats,
        }),
      });
      await api("/luft/household", {
        method: "POST",
        body: JSON.stringify({
          name: householdName.trim(),
          accepted: true,
        }),
      });
      for (const m of activeMembers) {
        const contact = m.contact.trim();
        const isEmail = contact.includes("@");
        const phoneDigits = contact.replace(/\D/g, "");
        const normalizedPhone = !isEmail
          ? phoneDigits.startsWith("57")
            ? `+${phoneDigits}`
            : `+57${phoneDigits}`
          : undefined;
        await api("/luft/household/invitations", {
          method: "POST",
          body: JSON.stringify({
            role: "BENEFICIARY",
            inviteeName: m.fullName.trim(),
            email: isEmail ? contact.toLowerCase() : undefined,
            phone: normalizedPhone,
            prefill: {
              fullName: m.fullName.trim(),
              birthDate: parseBirthDate(m.birthDate) ?? m.birthDate,
              documentType: m.documentType,
              document: m.document.replace(/\D/g, ""),
              chosenGoal: m.chosenGoal,
            },
          }),
        });
      }
      try {
        sessionStorage.removeItem("luft_family_signup");
        window.localStorage.removeItem("luft_classification");
      } catch {
        /* ignore */
      }
      setPhase("ready");
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function resendAllInvitations() {
    setBusy(true);
    setResendNotice("");
    setError("");
    try {
      const res = await api<{ resent: number }>("/luft/household/invitations/resend", {
        method: "POST",
        body: "{}",
      });
      setResendNotice(
        res.resent > 0
          ? `Reenviamos ${res.resent} invitación${res.resent === 1 ? "" : "es"}.`
          : "Tus invitaciones están activas.",
      );
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  // ── 14_3051-49870: ¡Tu hogar está listo! ──
  if (phase === "ready") {
    const inviteeFirstNames = activeMembers.map((m) => firstWord(m.fullName)).filter(Boolean);
    const inviteeSummary =
      inviteeFirstNames.length <= 1
        ? `${inviteeFirstNames[0] || "Tu familiar"} recibirá un enlace para unirse.`
        : `${formatSpanishList(inviteeFirstNames)} recibirán un enlace para unirse.`;
    return (
      <Screen blue>
        <div className="l-fam-ready">
          <div className="l-fam-halos" aria-hidden="true">
            <i className="outer" />
            <i className="inner" />
          </div>
          <div className="l-fam-mascot">
            <Spark size={22} className="sp sp-1" />
            <Spark size={26} className="sp sp-2" />
            <Spark size={18} className="sp sp-3" />
            <Lufty mood="happy" tone="white" width={202} motion="cheer" />
          </div>
          <h1>¡Tu hogar está listo!</h1>
          <p className="sub">
            Pagaste {cop(totalCOP)} y {householdName.trim()} ya está creada. Ya enviamos las invitaciones.
          </p>

          <div className="l-fam-glass-card">
            <div className="l-fam-rail">
              <div className="l-fam-rail-item">
                <div className="rail">
                  <span className="dot done"><Icon name="check" size={16} /></span>
                  <i className="line" />
                </div>
                <div className="txt">
                  <strong>Hogar creado y pagado</strong>
                  <small>{seats} rutas pagadas · 1 en uso, la tuya</small>
                </div>
              </div>
              <div className="l-fam-rail-item">
                <div className="rail">
                  <span className="dot active"><Icon name="schedule" size={16} /></span>
                  <i className="line" />
                </div>
                <div className="txt">
                  <strong>Invitaciones enviadas</strong>
                  <small>{inviteeSummary}</small>
                </div>
              </div>
              <div className="l-fam-rail-item dim">
                <div className="rail">
                  <span className="dot pending" />
                </div>
                <div className="txt">
                  <strong>Creen su primera meta</strong>
                  <small>Un propósito en común para aportar.</small>
                </div>
              </div>
            </div>

            <hr className="l-fam-glass-div" />

            <div className="l-fam-facts2">
              <div>
                <small>Rutas</small>
                <strong>1 de {seats} en uso</strong>
              </div>
              <div>
                <small>Privacidad</small>
                <strong>Solo lo que autorices</strong>
              </div>
            </div>
          </div>

          {resendNotice && <Alert type="success">{resendNotice}</Alert>}
          {error && <Alert>{error}</Alert>}
        </div>

        <div className="l-footer">
          <Button variant="white" onClick={onComplete}>Ir a mi hogar</Button>
          <button type="button" className="l-fam-ghost-link" onClick={() => void resendAllInvitations()} disabled={busy}>
            <Icon name="arrow_forward" size={16} />
            <span>{busy ? "Reenviando…" : "Reenviar invitaciones"}</span>
          </button>
        </div>
      </Screen>
    );
  }

  // ── 11_3051-49700: Step 4/7 — Crea tu hogar (Rutas) ──
  if (phase === "routes") {
    return (
      <Screen>
        <Header
          back
          onBack={onBackFromStart}
          progress={progress}
          step={`Paso ${stepNumber} de ${totalSteps}`}
          title="Crea tu hogar"
          subtitle="Elige cuántas rutas incluye tu plan"
        />
        <div className="l-body">
          <Card style={{ gap: 20 }}>
            <div className="l-stack" style={{ gap: 4 }}>
              <h2 style={{ fontSize: 18, lineHeight: "23px", fontWeight: 500 }}>¿Cuántas personas tendrán su ruta?</h2>
              <p className="l-fine" style={{ textAlign: "left" }}>Contándote a ti. Cada ruta es una identidad financiera independiente.</p>
            </div>

            <div className="l-stack" style={{ gap: 18 }}>
              <div className="l-fam-stepper" role="group" aria-label="Número de rutas">
                <button
                  type="button"
                  className="step-btn minus"
                  aria-label="Menos rutas"
                  disabled={seats <= 2}
                  onClick={() => {
                    const next = Math.max(2, seats - 1);
                    setSeats(next);
                    if (seatIndex >= next) setSeatIndex(next - 1);
                  }}
                >
                  <i />
                </button>
                <div className="val">
                  <strong>{seats}</strong>
                  <span>rutas completas</span>
                </div>
                <button
                  type="button"
                  className="step-btn plus"
                  aria-label="Más rutas"
                  disabled={seats >= 5}
                  onClick={() => setSeats(Math.min(5, seats + 1))}
                >
                  <Icon name="add" size={24} />
                </button>
              </div>

              <div className="l-fam-seat-dots" aria-hidden="true">
                {Array.from({ length: 5 }, (_, idx) => {
                  if (idx === 0) return <span key={idx} className="dot self">Tú</span>;
                  if (idx < seats) return <span key={idx} className="dot used"><Icon name="person" size={20} /></span>;
                  return <span key={idx} className="dot empty" />;
                })}
              </div>

              <p className="l-fine">Mínimo 2 · máximo 5</p>
            </div>

            <hr className="l-divider" />

            <div className="l-stack" style={{ gap: 4 }}>
              <div className="l-row between" style={{ padding: "8px 0" }}>
                <span className="l-muted">Precio por ruta</span>
                <strong style={{ fontWeight: 500 }}>{cop(pricePerSeatCOP)}</strong>
              </div>
              <div className="l-row between" style={{ padding: "8px 0" }}>
                <span className="l-muted">Pagas hoy · {seats} rutas</span>
                <strong style={{ fontWeight: 700 }}>{cop(totalCOP)}</strong>
              </div>
            </div>
          </Card>

          <div className="l-fam-support-box">
            <Icon name="favorite_fill" size={20} />
            <div>
              <strong>¿Alguien que solo quiere apoyar?</strong>
              <p>Invítalo como red de apoyo: aporta a las metas y no usa ruta.</p>
            </div>
          </div>

          <div className="l-fam-note">
            <Icon name="info" size={16} />
            <span>Pagas el total una sola vez al crear tu hogar. Tu familia no paga nada.</span>
          </div>
        </div>

        <div className="l-footer">
          <Button onClick={() => { setSeatIndex(0); setPhase("members"); }}>Continuar</Button>
        </div>
      </Screen>
    );
  }

  // ── 28/29/30: Step 5/7 — Arma tu familia ──
  if (phase === "members") {
    const activeMember = seatIndex > 0 ? members[seatIndex - 1] : null;
    const memberBirthIso = activeMember ? parseBirthDate(activeMember.birthDate) : null;
    const memberAge = memberBirthIso ? calculateAgeYears(memberBirthIso) : null;
    const memberOverYouth = memberAge !== null && memberAge > MAX_YOUTH_AGE;
    const memberFirst = activeMember ? firstWord(activeMember.fullName) : "";

    const seatTabs = (
      <div className="l-fam-header-seats" role="tablist" aria-label="Cupos del hogar">
        <div className="circles">
          {Array.from({ length: seats }, (_, idx) => {
            const isActive = idx === seatIndex;
            const isDone = idx < seatIndex;
            return (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={idx === 0 ? "Cupo 1: Tú" : `Cupo ${idx + 1}`}
                className={`circle ${isActive ? "active" : isDone ? "done" : "pending"}`}
                onClick={() => {
                  if (idx <= seatIndex || validateCurrentSeat()) {
                    setError("");
                    setSeatIndex(idx);
                  }
                }}
              >
                {idx === 0 && isActive ? (
                  <span>Tú</span>
                ) : isDone ? (
                  <Icon name="check" size={20} />
                ) : (
                  <Icon name="person" size={isActive ? 24 : 20} />
                )}
              </button>
            );
          })}
        </div>
        <div className="labels">
          {Array.from({ length: seats }, (_, idx) => {
            const label = idx === 0 ? "Tú" : firstWord(members[idx - 1]?.fullName || "") || `Cupo ${idx + 1}`;
            return (
              <span key={idx} className={idx === seatIndex ? "active" : ""}>
                {label}
              </span>
            );
          })}
        </div>
      </div>
    );

    const creatorDocFormatted = formatDocumentDisplay(creator.document);
    const creatorSummaryParts = [
      `${creator.fullName || "Titular"} (tú)`,
      creatorDocFormatted ? `${creator.documentType ?? "C.C"} ${creatorDocFormatted}` : "",
      creatorAge !== null ? `${creatorAge} años` : "",
      "según tu registro",
    ].filter(Boolean);

    return (
      <Screen>
        <Header
          back
          onBack={() => {
            setError("");
            if (seatIndex > 0) setSeatIndex(seatIndex - 1);
            else setPhase("routes");
          }}
          progress={progress}
          step={`Paso ${stepNumber} de ${totalSteps}`}
          title="Arma tu familia"
          subtitle={
            seatIndex === 0
              ? `Cupo 1 de ${seats} · Empecemos por ti`
              : `Cupo ${seatIndex + 1} de ${seats} · ¿Quién usará esta ruta?`
          }
          meta={seatTabs}
        />
        <div className="l-body">
          {seatIndex === 0 ? (
            <>
              <Card style={{ gap: 14 }}>
                <h2 style={{ fontSize: 18, lineHeight: "23px", fontWeight: 500 }}>Tú</h2>
                <p className="l-fine" style={{ textAlign: "left" }}>{creatorSummaryParts.join(" · ")}</p>
                {!creator.birthDate && (
                  <Field label="Fecha de nacimiento" valid={Boolean(creatorBirthIso) && (creatorAge ?? 0) >= MIN_ADULT_AGE}>
                    <input
                      name="creatorBirthDate"
                      inputMode="numeric"
                      placeholder="DD/MM/AAAA"
                      maxLength={10}
                      value={creatorBirthDate}
                      onChange={(e) => setCreatorBirthDate(formatBirthDateInput(e.target.value))}
                    />
                  </Field>
                )}
              </Card>

              <div className="l-stack" style={{ gap: 12 }}>
                <h2 style={{ fontSize: 18, lineHeight: "23px", fontWeight: 500 }}>¿Qué ruta tomarás?</h2>
                <div className="l-stack" role="radiogroup" aria-label="¿Qué ruta tomarás?">
                  <OptionCard
                    icon="eco"
                    title="Empezar mi vida financiera"
                    description={
                      creatorOverYouth
                        ? `Solo hasta ${MAX_YOUTH_AGE} años. Tienes ${creatorAge}.`
                        : "Ruta Joven · hasta 25 años. Para quien aún no tiene créditos."
                    }
                    selected={selfGoal === "START" && !creatorOverYouth}
                    disabled={creatorOverYouth}
                    state={creatorOverYouth ? "dim" : undefined}
                    onSelect={() => { if (!creatorOverYouth) setSelfGoal("START"); }}
                  />
                  <OptionCard
                    icon="trending_up"
                    title="Mejorar mi puntaje"
                    description="Ruta Senior. Para quien ya tiene créditos o tarjeta."
                    selected={selfGoal === "IMPROVE_SCORE" || creatorOverYouth}
                    onSelect={() => setSelfGoal("IMPROVE_SCORE")}
                  />
                </div>
              </div>

              <div className="l-fam-note">
                <Icon name="info" size={16} />
                <span>La ruta Joven es solo hasta 25 años. Desde los 18 años se puede tomar Mejorar mi puntaje.</span>
              </div>
            </>
          ) : activeMember ? (
            <>
              <Card style={{ gap: 16 }}>
                <h2 style={{ fontSize: 18, lineHeight: "23px", fontWeight: 500 }}>Datos de la persona</h2>
                <Field label="Nombre completo" valid={activeMember.fullName.trim().length >= 3}>
                  <input
                    placeholder="Ej: Andrés Oliveros"
                    value={activeMember.fullName}
                    onChange={(e) => updateMember(seatIndex - 1, { fullName: e.target.value })}
                  />
                </Field>
                <Field
                  label="Fecha de nacimiento"
                  valid={Boolean(memberBirthIso) && (memberAge ?? 0) >= MIN_ADULT_AGE}
                  invalid={Boolean(memberBirthIso) && (memberAge ?? 18) < MIN_ADULT_AGE}
                >
                  <input
                    inputMode="numeric"
                    placeholder="DD/MM/AAAA"
                    maxLength={10}
                    value={activeMember.birthDate}
                    onChange={(e) => updateMember(seatIndex - 1, { birthDate: formatBirthDateInput(e.target.value) })}
                  />
                </Field>
                <div className="l-stack" style={{ gap: 8 }}>
                  <span className="l-small">Tipo de documento</span>
                  <Segmented<DocumentType>
                    label="Tipo de documento"
                    value={activeMember.documentType}
                    onChange={(docType) => updateMember(seatIndex - 1, { documentType: docType })}
                    options={DOCUMENT_TYPES.map((d) => ({ value: d.value, label: d.label }))}
                  />
                </div>
                <Field label="Número de documento" valid={/^\d{6,12}$/.test(activeMember.document.replace(/\D/g, ""))}>
                  <input
                    inputMode="numeric"
                    placeholder="Tu número sin puntos"
                    value={activeMember.document}
                    onChange={(e) => {
                      const d = e.target.value.replace(/\D/g, "").slice(0, 12);
                      updateMember(seatIndex - 1, { document: d ? formatDocumentDisplay(d) : "" });
                    }}
                  />
                </Field>
                <Field label="Celular o correo" valid={isValidContact(activeMember.contact)}>
                  <input
                    placeholder="Ej: +57 310 555 0192 o correo@ejemplo.com"
                    value={activeMember.contact}
                    onChange={(e) => updateMember(seatIndex - 1, { contact: e.target.value })}
                  />
                </Field>
                {memberAge !== null && (
                  <p className="l-fine" style={{ textAlign: "left", color: memberAge < MIN_ADULT_AGE ? "var(--l-red-500)" : undefined }}>
                    {memberAge < MIN_ADULT_AGE
                      ? "Cada integrante con ruta debe tener al menos 18 años."
                      : `Tiene ${memberAge} años. Le enviaremos la invitación a este contacto.`}
                  </p>
                )}
              </Card>

              <div className="l-stack" style={{ gap: 12 }}>
                <h2 style={{ fontSize: 18, lineHeight: "23px", fontWeight: 500 }}>¿Qué ruta tomará?</h2>
                <div className="l-stack" role="radiogroup" aria-label="¿Qué ruta tomará?">
                  <OptionCard
                    icon="eco"
                    title="Empezar mi vida financiera"
                    description={
                      memberOverYouth
                        ? `Solo hasta ${MAX_YOUTH_AGE} años. ${memberFirst || "Esta persona"} tiene ${memberAge}.`
                        : "Ruta Joven · hasta 25 años. Para quien aún no tiene créditos."
                    }
                    selected={activeMember.chosenGoal === "START" && !memberOverYouth}
                    disabled={memberOverYouth}
                    state={memberOverYouth ? "dim" : undefined}
                    onSelect={() => { if (!memberOverYouth) updateMember(seatIndex - 1, { chosenGoal: "START" }); }}
                  />
                  <OptionCard
                    icon="trending_up"
                    title="Mejorar mi puntaje"
                    description="Ruta Senior. Para quien ya tiene créditos o tarjeta."
                    selected={activeMember.chosenGoal === "IMPROVE_SCORE" || memberOverYouth}
                    onSelect={() => updateMember(seatIndex - 1, { chosenGoal: "IMPROVE_SCORE" })}
                  />
                </div>
              </div>

              <div className="l-fam-note">
                <Icon name="info" size={16} />
                <span>
                  {memberAge !== null && memberAge <= MAX_YOUTH_AGE
                    ? "¿Tiene menos de 25 pero ya maneja créditos o tarjeta? Elige Mejorar mi puntaje."
                    : "La ruta Joven es solo hasta 25 años. Desde los 18 años se puede tomar Mejorar mi puntaje."}
                </span>
              </div>
            </>
          ) : null}

          {error && <Alert>{error}</Alert>}
        </div>

        <div className="l-footer">
          <Button onClick={nextSeatOrStep}>{seatIndex < seats - 1 ? "Siguiente cupo" : "Continuar"}</Button>
        </div>
      </Screen>
    );
  }

  // ── 12_3051-49771 & 13_3051-49819: Step 6/7 — Nombra tu hogar y acepta la autorización ──
  if (phase === "name") {
    const nameInvalid = nameTouchedError && householdName.trim().length < 2;
    const showBottomValidation = nameTouchedError && (householdName.trim().length < 2 || !consentAccepted);
    return (
      <Screen>
        <Header
          back
          onBack={() => {
            setSeatIndex(seats - 1);
            setPhase("members");
          }}
          progress={progress}
          step={`Paso ${stepNumber} de ${totalSteps}`}
          title="Crea tu hogar"
          subtitle="Nombra tu hogar y acepta la autorización"
        />
        <div className="l-body">
          <Card style={{ gap: 16 }}>
            <Field
              label="Nombre del hogar"
              valid={householdName.trim().length >= 2}
              invalid={nameInvalid}
              hint={nameInvalid ? "Escribe un nombre para tu hogar." : undefined}
            >
              <input
                name="householdName"
                placeholder="Ej: Familia Oliveros"
                maxLength={80}
                value={householdName}
                onChange={(e) => setHouseholdName(e.target.value)}
              />
            </Field>

            <div className="l-fam-plan-summary">
              <span className="ico"><Icon name="group" size={20} /></span>
              <div className="l-grow">
                <strong>Plan familiar · {seats} rutas</strong>
                <small>{cop(totalCOP)} · pago único</small>
              </div>
              <button type="button" className="l-link" onClick={() => setPhase("routes")}>Cambiar</button>
            </div>
          </Card>

          <div className="l-fam-auth-card">
            <div className="l-row between">
              <span className="eyebrow">TEXTO DE LA AUTORIZACIÓN</span>
              <span className="ver">Versión {AUTHORIZATION_VERSION}</span>
            </div>
            <p className={expandAuth ? "" : "clamp"}>{AUTHORIZATION_TEXT}</p>
            <button type="button" className="l-link" onClick={() => setExpandAuth(!expandAuth)}>
              {expandAuth ? "Mostrar menos" : "Leer texto completo"}
            </button>
          </div>

          <label className={`l-fam-consent-tile ${consentAccepted ? "on" : ""}`}>
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
            />
            <span className="box">{consentAccepted && <Icon name="check" size={16} />}</span>
            <div className="l-grow">
              <strong>Acepto participar en este hogar</strong>
              <p>Mi cuenta, expediente, puntaje y productos siguen siendo míos. Solo comparto lo que autorice y puedo salir cuando quiera.</p>
            </div>
          </label>

          {showBottomValidation && (
            <div className="l-fam-validation" role="alert">
              <Icon name="warning" size={16} />
              <span>Para crear tu hogar, escribe un nombre y acepta la autorización.</span>
            </div>
          )}
        </div>

        <div className="l-footer">
          <Button onClick={continueToPayment}>Continuar al pago</Button>
        </div>
      </Screen>
    );
  }

  // ── 15_3065-49896: Step 7/7 — Paga tu hogar ──
  return (
    <Screen>
      <Header
        back
        onBack={() => setPhase("name")}
        progress={100}
        step={`Paso ${stepNumber} de ${totalSteps}`}
        title="Paga tu hogar"
        subtitle={`${householdName.trim()} · ${seats} rutas`}
      />
      <div className="l-body">
        <Card className="center" style={{ gap: 6 }}>
          <span className="l-small" style={{ fontSize: 12, fontWeight: 500, letterSpacing: ".04em" }}>TOTAL A PAGAR</span>
          <div className="l-big-number">{cop(totalCOP)}</div>
          <p className="l-fine">Pago único · {seats} rutas de {cop(pricePerSeatCOP)}</p>
          <div className="l-fam-benefit">
            <Icon name="check_circle_fill" size={22} />
            <span>Tu familia no tendrá que pagar nada.</span>
          </div>
        </Card>

        <div className="l-stack" style={{ gap: 10 }}>
          <h2 style={{ fontSize: 16, lineHeight: "21px", fontWeight: 500 }}>Elige cómo pagar</h2>
          <div className="l-stack" role="radiogroup" aria-label="Elige cómo pagar">
            <OptionCard
              icon="account_balance"
              title="PSE"
              description="Débito desde tu cuenta bancaria"
              selected={paymentMethod === "PSE"}
              onSelect={() => setPaymentMethod("PSE")}
            />
            <OptionCard
              icon="account_balance_wallet"
              title="Nequi"
              description="Paga desde tu billetera digital"
              selected={paymentMethod === "NEQUI"}
              onSelect={() => setPaymentMethod("NEQUI")}
            />
            <OptionCard
              icon="credit_card"
              title="Tarjeta débito"
              description="Visa o Mastercard débito"
              selected={paymentMethod === "DEBIT"}
              onSelect={() => setPaymentMethod("DEBIT")}
            />
          </div>
        </div>

        {error && <Alert>{error}</Alert>}
      </div>

      <div className="l-footer">
        <Button onClick={() => void submitHouseholdPayment()} disabled={busy}>
          {busy ? "Procesando pago…" : `Pagar ${cop(totalCOP)}`}
        </Button>
        <small className="l-row center" style={{ gap: 6 }}>
          <Icon name="lock" size={14} />
          <span>Pago seguro · Recibirás el comprobante por correo</span>
        </small>
      </div>
    </Screen>
  );
}
