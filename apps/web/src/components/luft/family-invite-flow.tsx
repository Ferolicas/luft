"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage, money as cop } from "@/lib/api";
import { DOCUMENT_TYPES, type DocumentType } from "@/lib/experience";
import {
  calculateAgeYears,
  formatBirthDateInput,
  MAX_YOUTH_AGE,
  MIN_ADULT_AGE,
  parseBirthDate,
  shortDate,
  shortDateYear,
} from "@/lib/journey";
import { forgetInvitation } from "@/lib/v2/api";
import type { InvitationPreview } from "@/lib/v2/types";
import {
  Alert,
  BackButton,
  Button,
  Card,
  Celebration,
  Checkbox,
  Field,
  Header,
  Icon,
  Luft,
  Lufty,
  Screen,
  Segmented,
  Sheet,
  Spark,
  Tip,
} from "./ui";

const FAMILY_INVITE_SLIDES = [
  {
    art: "/luft/familia-onboarding-1.svg",
    title: "Un hogar,\ncada quien con su ruta",
    text: "Acompaña a tu familia. Cada integrante construye su propio historial.",
    cta: "Siguiente",
  },
  {
    art: "/luft/familia-onboarding-2.svg",
    title: "Metas que logran\njuntos",
    text: "Ahorren para lo que importa. Cada aporte se declara y tú lo confirmas.",
    cta: "Siguiente",
  },
  {
    art: "/luft/familia-onboarding-3.svg",
    title: "Tú decides qué\nse comparte",
    text: "Tu cuenta y tus productos nunca se comparten. Tus avances, solo si quieres.",
    cta: "Empezar",
  },
];

const CHECKS = [
  (value: string) => value.length >= 12,
  (value: string) => /\d/.test(value),
  (value: string) => /[A-Z]/.test(value),
  (value: string) => /[a-z]/.test(value),
];
const RULES = [
  { label: "12+ caracteres", test: CHECKS[0] },
  { label: "Un número", test: CHECKS[1] },
  { label: "Mayúscula y minúscula", test: (value: string) => CHECKS[2](value) && CHECKS[3](value) },
];
const STRENGTH = ["Muy débil", "Débil", "Aceptable", "Casi", "Segura"];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Phase = "received" | "slide-0" | "slide-1" | "slide-2" | "step-1" | "step-2" | "otp" | "login" | "step-3" | "step-4" | "welcome";

interface Verification {
  challengeId: string;
  delivery: string;
  testCode?: string;
}

function firstWord(name: string) {
  return name.trim().split(/\s+/)[0] || "amigo";
}

function formatDocumentInput(doc: string) {
  const digits = doc.replace(/\D/g, "");
  if (!digits) return "";
  return new Intl.NumberFormat("es-CO").format(Number(digits));
}

function stripCountryPrefix(phone?: string | null) {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("57") && digits.length === 12) return digits.slice(2);
  return digits;
}

function shortThousand(amountCOP: number) {
  if (amountCOP % 1_000 === 0 && amountCOP < 1_000_000) {
    return `$${Math.round(amountCOP / 1_000)} mil`;
  }
  return cop(amountCOP);
}

function nextMonth15Date() {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const candidate = new Date(Date.UTC(y, m, 15));
  if (candidate.getTime() <= now.getTime()) {
    return new Date(Date.UTC(y, m + 1, 15));
  }
  return candidate;
}

export function FamilyInviteFlow({
  token,
  invitation,
  initialHasSession,
}: {
  token: string;
  invitation: InvitationPreview;
  initialHasSession: boolean;
}) {
  const router = useRouter();
  const prefill = invitation.prefill!;
  const [phase, setPhase] = useState<Phase>("received");
  const [hasSession, setHasSession] = useState(initialHasSession);
  const [mode, setMode] = useState<"closed" | "invite" | "public">("invite");

  const [fullName, setFullName] = useState(prefill.fullName);
  const [birthDate, setBirthDate] = useState(() => formatBirthDateInput(prefill.birthDate));
  const [documentType, setDocumentType] = useState<DocumentType>(prefill.documentType ?? "CC");
  const [document, setDocument] = useState(() => formatDocumentInput(prefill.document));
  const [email, setEmail] = useState(prefill.email ?? "");
  const [phone, setPhone] = useState(() => stripCountryPrefix(prefill.phone));

  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [inviteCode, setInviteCode] = useState("");
  const [terms, setTerms] = useState(false);
  const [bureau, setBureau] = useState(false);

  const [verification, setVerification] = useState<Verification | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [loginIdentifier, setLoginIdentifier] = useState(prefill.email ?? "");
  const [loginPassword, setLoginPassword] = useState("");

  const [doubtsOpen, setDoubtsOpen] = useState(false);
  const [promissoryAccepted, setPromissoryAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    api<{ mode: "closed" | "invite" | "public" }>("/auth/registration-settings")
      .then((res) => setMode(res.mode))
      .catch(() => undefined);
  }, []);

  const birthIso = parseBirthDate(birthDate);
  const ageYears = birthIso ? calculateAgeYears(birthIso) : null;
  const effectiveGoal: "START" | "IMPROVE_SCORE" =
    prefill.chosenGoal === "START" && ageYears !== null && ageYears > MAX_YOUTH_AGE
      ? "IMPROVE_SCORE"
      : prefill.chosenGoal;

  const inviterFullName = invitation.inviterFullName || invitation.inviterFirstName;
  const pricePerSeatCOP = invitation.pricePerSeatCOP ?? 600_000;
  const termMonths = invitation.termMonths ?? 6;
  const monthlyInstallmentCOP = invitation.monthlyInstallmentCOP ?? Math.round(pricePerSeatCOP / termMonths);
  const firstReportDate = nextMonth15Date();
  const routeLabel = effectiveGoal === "START" ? "Empezar mi vida financiera" : "Mejorar mi puntaje";

  const slideIdx = phase === "slide-0" ? 0 : phase === "slide-1" ? 1 : phase === "slide-2" ? 2 : null;
  const moveSlide = useCallback(
    (delta: 1 | -1) => {
      if (slideIdx === null) return;
      const next = slideIdx + delta;
      if (next < 0) {
        setPhase("received");
        return;
      }
      if (next >= FAMILY_INVITE_SLIDES.length) {
        setPhase(hasSession ? "step-3" : "step-1");
        return;
      }
      setPhase(`slide-${next}` as Phase);
    },
    [slideIdx, hasSession],
  );

  function submitStep1(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (fullName.trim().length < 3) return setError("Escribe tu nombre completo.");
    if (!birthIso) return setError("Ingresa una fecha de nacimiento válida (DD/MM/AAAA).");
    if ((ageYears ?? 0) < MIN_ADULT_AGE) return setError("Debes tener al menos 18 años para unirte a un hogar en LUFT.");
    if (!/^\d{6,12}$/.test(document.replace(/\D/g, ""))) return setError("Ingresa un número de documento válido.");
    if (!EMAIL.test(email.trim())) return setError("Ingresa un correo electrónico válido.");
    if (!/^3\d{9}$/.test(phone.replace(/\D/g, ""))) return setError("Escribe un celular colombiano de 10 dígitos que empiece por 3.");
    setPhase(hasSession ? "step-3" : "step-2");
  }

  async function submitStep2(e: FormEvent) {
    e.preventDefault();
    setError("");
    const passed = CHECKS.filter((t) => t(password)).length;
    if (passed < CHECKS.length) return setError("Tu contraseña aún no cumple todos los requisitos.");
    if (!terms) return setError("Debes aceptar los Términos y Condiciones.");
    setBusy(true);
    try {
      const res = await api<{ verification: Verification }>("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          fullName: fullName.trim(),
          birthDate: birthIso ?? undefined,
          documentType,
          document: document.replace(/\D/g, ""),
          phone: `+57${phone.replace(/\D/g, "")}`,
          email: email.trim().toLowerCase(),
          password,
          inviteCode: inviteCode || undefined,
          consentAccepted: true,
          consentVersion: "2026-09-01-restaurar",
        }),
      });
      setVerification(res.verification);
      setOtpCode(res.verification.testCode ?? "");
      setPhase("otp");
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function submitOtp(e: FormEvent) {
    e.preventDefault();
    if (!verification) return;
    setBusy(true);
    setError("");
    try {
      await api("/auth/verify-phone", {
        method: "POST",
        body: JSON.stringify({ challengeId: verification.challengeId, code: otpCode }),
      });
      setHasSession(true);
      if (bureau) {
        await api("/luft/consents", {
          method: "POST",
          body: JSON.stringify({ kind: "BUREAU_QUERY", accepted: true, version: "2026-09-01" }),
        }).catch(() => undefined);
      }
      setPhase("step-3");
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function submitInlineLogin(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api<{ next?: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier: loginIdentifier.trim(), password: loginPassword }),
      });
      if (res.next) {
        window.localStorage.setItem("luft_pending_invitation", token);
        router.push("/login");
        return;
      }
      setHasSession(true);
      setPhase("step-3");
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function signPromissoryAndJoin() {
    if (!promissoryAccepted) return;
    setBusy(true);
    setError("");
    try {
      await api(`/luft/invitations/${encodeURIComponent(token)}/accept`, {
        method: "POST",
        body: JSON.stringify({
          accepted: true,
          version: invitation.consent.version,
          promissoryAccepted: true,
          chosenGoal: effectiveGoal,
        }),
      });
      forgetInvitation();
      setPhase("welcome");
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  // ── 16_3065-49974: Invitado · Invitation Received ──
  if (phase === "received") {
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
          <h1>{invitation.inviterFirstName} te invitó a su hogar</h1>
          <p className="sub">
            Tu ruta en {invitation.householdName} ya está pagada. Solo te falta unirte.
          </p>

          <div className="l-fam-glass-card">
            <div className="l-fam-rail">
              <div className="l-fam-rail-item">
                <div className="rail">
                  <span className="dot done"><Icon name="check" size={16} /></span>
                  <i className="line" />
                </div>
                <div className="txt">
                  <strong>Tu ruta ya está pagada</strong>
                  <small>{invitation.inviterFirstName} pagó el plan completo del hogar.</small>
                </div>
              </div>
              <div className="l-fam-rail-item">
                <div className="rail">
                  <span className="dot active"><Icon name="schedule" size={16} /></span>
                  <i className="line" />
                </div>
                <div className="txt">
                  <strong>Firmas tu pagaré con Startif</strong>
                  <small>Para reportar tus cuotas a las centrales.</small>
                </div>
              </div>
              <div className="l-fam-rail-item dim">
                <div className="rail">
                  <span className="dot pending" />
                </div>
                <div className="txt">
                  <strong>Construyes tu historial</strong>
                  <small>Una cuota a tiempo cada mes en tu reporte.</small>
                </div>
              </div>
            </div>

            <hr className="l-fam-glass-div" />

            <div className="l-fam-facts2">
              <div>
                <small>Pagado por</small>
                <strong>{inviterFullName}</strong>
              </div>
              <div>
                <small>Tu ruta</small>
                <strong>{routeLabel}</strong>
              </div>
            </div>
          </div>
        </div>

        <div className="l-footer">
          <Button variant="white" onClick={() => setPhase("slide-0")}>
            Aceptar invitación
          </Button>
          <button
            type="button"
            className="l-fam-ghost-link"
            onClick={() => router.push(hasSession ? "/app" : "/")}
          >
            <Icon name="arrow_forward" size={16} />
            <span>Ahora no</span>
          </button>
        </div>
      </Screen>
    );
  }

  // ── 22/23/24: Invitado · Family Onboarding Slides ──
  if (slideIdx !== null) {
    const slide = FAMILY_INVITE_SLIDES[slideIdx];
    return (
      <Screen>
        <div className="l-plain-top">
          <BackButton light onClick={() => moveSlide(-1)} />
          <button
            type="button"
            className="l-skip"
            style={{ background: "transparent", border: 0, cursor: "pointer" }}
            onClick={() => setPhase(hasSession ? "step-3" : "step-1")}
          >
            Saltar
          </button>
        </div>
        <section
          className="l-onboard"
          aria-roledescription="carrusel"
          aria-label="Así funciona LUFT Familia"
          onPointerDown={(e) => {
            if (e.pointerType !== "mouse" || e.button === 0) drag.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={(e) => {
            const start = drag.current;
            drag.current = null;
            if (!start) return;
            const dx = e.clientX - start.x;
            const dy = e.clientY - start.y;
            if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.5) moveSlide(dx < 0 ? 1 : -1);
          }}
          onPointerCancel={() => { drag.current = null; }}
        >
          <div className="slide" key={slideIdx}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <div className="art"><img src={slide.art} alt="" draggable={false} /></div>
            <div className="l-dots" aria-hidden="true">
              {FAMILY_INVITE_SLIDES.map((_, idx) => <i key={idx} className={idx === slideIdx ? "on" : ""} />)}
            </div>
            <h1 style={{ whiteSpace: "pre-line" }}>{slide.title}</h1>
            <p>{slide.text}</p>
          </div>
        </section>
        <div className="l-footer">
          <Button arrow onClick={() => moveSlide(1)}>{slide.cta}</Button>
        </div>
      </Screen>
    );
  }

  // ── 25_3077-46592: Paso 1 de 4 — Confirma tus datos ──
  if (phase === "step-1") {
    const missingLabel = !prefill.phone ? "Solo te falta tu celular." : !prefill.email ? "Solo te falta tu correo." : "Tus datos ya vienen listos.";
    return (
      <Screen>
        <Header
          back
          onBack={() => setPhase("slide-2")}
          progress={25}
          step="Paso 1 de 4"
          title="Confirma tus datos"
          subtitle={`${invitation.inviterFirstName} los agregó al invitarte. Revísalos.`}
        />
        <form className="l-body" onSubmit={submitStep1}>
          <Card>
            <Field label="Nombre completo" valid={fullName.trim().length >= 3}>
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </Field>
            <Field
              label="Fecha de nacimiento"
              valid={Boolean(birthIso) && (ageYears ?? 0) >= MIN_ADULT_AGE}
              invalid={Boolean(birthIso) && (ageYears ?? 18) < MIN_ADULT_AGE}
            >
              <input
                inputMode="numeric"
                placeholder="DD/MM/AAAA"
                maxLength={10}
                value={birthDate}
                onChange={(e) => setBirthDate(formatBirthDateInput(e.target.value))}
                required
              />
            </Field>
            <div className="l-stack" style={{ gap: 8 }}>
              <span className="l-small">Tipo de documento</span>
              <Segmented<DocumentType>
                label="Tipo de documento"
                value={documentType}
                onChange={setDocumentType}
                options={DOCUMENT_TYPES.map((d) => ({ value: d.value, label: d.label }))}
              />
            </div>
            <Field label="Número de documento" valid={/^\d{6,12}$/.test(document.replace(/\D/g, ""))}>
              <input
                inputMode="numeric"
                placeholder="Tu número sin puntos"
                value={document}
                onChange={(e) => setDocument(formatDocumentInput(e.target.value.slice(0, 16)))}
                required
              />
            </Field>
            <Field label="Correo electrónico" valid={EMAIL.test(email.trim())}>
              <input
                type="email"
                placeholder="tucorreo@ejemplo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </Field>
            <Field label="Número de celular" valid={/^3\d{9}$/.test(phone.replace(/\D/g, ""))}>
              <input
                type="tel"
                inputMode="numeric"
                placeholder="300 123 4567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </Field>
          </Card>

          <Tip lufty title="Hola, soy Lufty">
            {missingLabel} Si algo no está bien, corrígelo aquí.
          </Tip>
          {error && <Alert>{error}</Alert>}

          <div className="l-footer" style={{ margin: "auto -16px -24px" }}>
            <Button type="submit" arrow>Continuar</Button>
          </div>
        </form>
      </Screen>
    );
  }

  // ── 26_3077-46647: Paso 2 de 4 — Protege tu cuenta ──
  if (phase === "step-2") {
    const passed = CHECKS.filter((t) => t(password)).length;
    return (
      <Screen>
        <Header
          back
          onBack={() => setPhase("step-1")}
          progress={50}
          step="Paso 2 de 4"
          title="Protege tu cuenta"
          subtitle="Crea una contraseña segura y revisa las autorizaciones."
        />
        <form className="l-body" onSubmit={(e) => void submitStep2(e)}>
          {mode === "closed" && <Alert type="warning">El registro está temporalmente cerrado.</Alert>}
          <Card>
            <Field
              label="Contraseña"
              trailing={
                <button type="button" onClick={() => setShowPass(!showPass)} aria-label={showPass ? "Ocultar contraseña" : "Mostrar contraseña"}>
                  <Icon name="visibility" />
                </button>
              }
            >
              <input
                name="password"
                type={showPass ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={12}
                maxLength={128}
                required
              />
            </Field>
            <div className="l-strength" aria-live="polite">
              {CHECKS.map((_, index) => <i key={index} className={index < passed ? "on" : ""} />)}
              <span>{password ? STRENGTH[passed] : ""}</span>
            </div>
            <div className="l-rules-box">
              <div className="l-rules">
                {RULES.map((rule) => (
                  <span key={rule.label} className={rule.test(password) ? "ok" : ""}>
                    <Icon name="check" size={14} />{rule.label}
                  </span>
                ))}
              </div>
            </div>
            {mode === "invite" && (
              <Field label="Código de acceso para pruebas" hint="Durante el piloto el registro es por invitación.">
                <input name="inviteCode" autoComplete="off" value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} required />
              </Field>
            )}
            <hr className="l-divider" />
            <Checkbox checked={terms} onChange={setTerms} required>
              Acepto los <Link className="l-link" href="/legal/terminos" target="_blank">Términos y Condiciones</Link> y autorizo a Tureporte S.A.S., responsable de LUFT, el tratamiento de mis datos según su <a className="l-link" href="https://restaurar.co/privacy" target="_blank" rel="noreferrer">Política de tratamiento de datos</a>.
            </Checkbox>
            <Checkbox checked={bureau} onChange={setBureau}>
              Autorizo la consulta de mi historial en Datacrédito y TransUnion.
            </Checkbox>
          </Card>

          <Tip lufty title="Sin impacto en tu puntaje">
            Consultar tu historial con <Luft /> no tiene costo.
          </Tip>
          {error && <Alert>{error}</Alert>}

          <div className="l-footer" style={{ margin: "auto -16px -24px" }}>
            <Button type="submit" arrow disabled={busy || mode === "closed" || !terms}>
              {busy ? "Creando tu cuenta…" : "Crear mi cuenta"}
            </Button>
            <small>
              ¿Ya tienes cuenta?{" "}
              <button type="button" className="l-link" style={{ background: "transparent", border: 0, padding: 0, cursor: "pointer" }} onClick={() => { setError(""); setPhase("login"); }}>
                Inicia sesión
              </button>
            </small>
          </div>
        </form>
      </Screen>
    );
  }

  // ── Verificación SMS en línea tras Paso 2 ──
  if (phase === "otp") {
    return (
      <Screen>
        <Header
          back
          onBack={() => setPhase("step-2")}
          progress={50}
          step="Paso 2 de 4"
          title="Confirma que eres tú"
          subtitle="Enviamos un código de seis dígitos por SMS al celular que registraste."
        />
        <form className="l-body" onSubmit={(e) => void submitOtp(e)}>
          <Card>
            {error && <Alert>{error}</Alert>}
            {verification?.testCode && (
              <Alert type="info">
                Código temporal del piloto: <strong>{verification.testCode}</strong>.
              </Alert>
            )}
            <Field label="Código de 6 dígitos" valid={/^\d{6}$/.test(otpCode)}>
              <input
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder="000000"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                required
                autoFocus
              />
            </Field>
          </Card>
          <Tip lufty title="¿No llegó?">El SMS puede tardar hasta un minuto.</Tip>
          <div className="l-footer" style={{ margin: "auto -16px -24px" }}>
            <Button type="submit" arrow disabled={busy}>
              {busy ? "Verificando…" : "Verificar y continuar"}
            </Button>
          </div>
        </form>
      </Screen>
    );
  }

  // ── Inicio de sesión en línea si el invitado ya tenía cuenta ──
  if (phase === "login") {
    return (
      <Screen>
        <Header
          back
          onBack={() => setPhase("step-2")}
          progress={50}
          step="Paso 2 de 4"
          title="Inicia sesión"
          subtitle={`Entra a tu cuenta para unirte a ${invitation.householdName}.`}
        />
        <form className="l-body" onSubmit={(e) => void submitInlineLogin(e)}>
          <Card>
            {error && <Alert>{error}</Alert>}
            <Field label="Correo o usuario">
              <input value={loginIdentifier} onChange={(e) => setLoginIdentifier(e.target.value)} required />
            </Field>
            <Field label="Contraseña">
              <input type="password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} required />
            </Field>
          </Card>
          <div className="l-footer" style={{ margin: "auto -16px -24px" }}>
            <Button type="submit" arrow disabled={busy}>
              {busy ? "Entrando…" : "Entrar y continuar"}
            </Button>
          </div>
        </form>
      </Screen>
    );
  }

  // ── 17_3065-50081: Paso 3 de 4 — Tu pagaré con Startif ──
  if (phase === "step-3") {
    return (
      <Screen>
        <Header
          back
          onBack={() => setPhase(initialHasSession ? "slide-2" : "step-1")}
          progress={75}
          step="Paso 3 de 4"
          title="Tu pagaré con Startif"
          subtitle="Ya está pagado. Solo falta tu firma."
        />
        <div className="l-body">
          <Card className="l-center">
            <span className="l-small" style={{ letterSpacing: ".08em", fontWeight: 500 }}>
              Tu ruta en {invitation.householdName}
            </span>
            <div className="l-big-number">{cop(pricePerSeatCOP)}</div>
            <p className="l-muted" style={{ textWrap: "balance" }}>
              {termMonths} cuotas de {cop(monthlyInstallmentCOP)}, ya pagadas por {inviterFullName}.
            </p>
            <div className="l-facts" style={{ width: "100%" }}>
              <div>
                Plazo
                <strong>{termMonths}</strong>
                meses
                <span className="viz bars" aria-hidden="true">
                  {Array.from({ length: 12 }, (_, idx) => <i key={idx} className={idx < termMonths ? "on" : ""} />)}
                </span>
              </div>
              <div>
                Cuota
                <strong>{shortThousand(monthlyInstallmentCOP)}</strong>
                ya pagada
                <span className="viz blocks" aria-hidden="true"><i /><i /><i /></span>
              </div>
              <div>
                Reporte
                <strong>Mensual</strong>
                a centrales
                <span className="viz line" aria-hidden="true">
                  <svg viewBox="0 0 78 22" preserveAspectRatio="none" fill="none">
                    <path d="M1 19l22-4 20 2 33-12v17H1z" fill="#35c77a" fillOpacity=".14" />
                    <path d="M1 19l22-4 20 2 33-12" stroke="#35c77a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                  </svg>
                </span>
              </div>
            </div>
          </Card>

          <Tip lufty title="¿Por qué firmar si ya está pagado?">
            Así Startif reporta tus cuotas a tiempo a las centrales y tu historial sube.
          </Tip>
        </div>

        <div className="l-footer">
          <Button arrow onClick={() => setPhase("step-4")}>Revisar y firmar</Button>
          <Button variant="secondary" onClick={() => setDoubtsOpen(true)}>Tengo dudas</Button>
          <small>Startif, aliado de LUFT, emite el pagaré.</small>
        </div>

        {doubtsOpen && (
          <Sheet title="Sobre tu pagaré ya pagado" onClose={() => setDoubtsOpen(false)}>
            <div className="l-sheet-title">
              <h2>¿Cómo funciona tu pagaré?</h2>
              <button type="button" className="l-round light" aria-label="Cerrar" onClick={() => setDoubtsOpen(false)}>
                <Icon name="close" />
              </button>
            </div>
            <p className="l-muted">
              {inviterFullName} ya pagó la totalidad de tu ruta ({cop(pricePerSeatCOP)}) al crear {invitation.householdName}. Tú no tendrás que pagar ninguna cuota.
            </p>
            <p className="l-muted">
              Al firmar el pagaré a tu nombre, Startif puede registrar la obligación saldada a tiempo mes a mes ante las centrales de información, construyendo tu propio historial crediticio independiente.
            </p>
            <Button onClick={() => setDoubtsOpen(false)}>Entendido</Button>
          </Sheet>
        )}
      </Screen>
    );
  }

  // ── 18_3065-50188: Paso 4 de 4 — Antes de firmar ──
  if (phase === "step-4") {
    return (
      <Screen>
        <Header
          back
          onBack={() => setPhase("step-3")}
          progress={100}
          step="Paso 4 de 4"
          title="Antes de firmar"
          subtitle="Revisa tu pagaré. Todo claro, sin letra pequeña."
        />
        <div className="l-body">
          <Card>
            <div className="l-row">
              <span className="l-icon-box"><Icon name="home" size={24} /></span>
              <span className="l-grow">
                <strong style={{ fontWeight: 500, fontSize: 16 }}>Pagaré con Startif</strong>
                <span className="l-small" style={{ display: "block" }}>Cuotas pagadas por {inviterFullName}</span>
              </span>
            </div>
            <div className="l-kv">
              <div>Valor del pagaré<strong className="blue">{cop(pricePerSeatCOP)}</strong></div>
              <div>Plazo<strong>{termMonths} meses</strong></div>
              <div>Cuota mensual<strong>{cop(monthlyInstallmentCOP)}</strong></div>
              <div>Primera cuota<strong>{shortDateYear(firstReportDate)}</strong></div>
              <div>Lo que pagas tú<strong>$0</strong></div>
            </div>
          </Card>

          <Tip tone="amber" icon="warning" title="Es un pagaré real con Startif">
            Sus {termMonths} cuotas ya están pagadas. Startif las reporta cada mes a las centrales.
          </Tip>

          <Checkbox checked={promissoryAccepted} onChange={setPromissoryAccepted} row>
            Entiendo que firmo un pagaré y que sus cuotas ya están pagadas.
          </Checkbox>

          <p className="l-fine" style={{ fontWeight: 500, color: "var(--l-n-600)" }}>
            Startif te enviará una copia del pagaré firmado a tu correo.
          </p>

          {error && <Alert>{error}</Alert>}
        </div>

        <div className="l-footer">
          <Button onClick={() => void signPromissoryAndJoin()} disabled={!promissoryAccepted || busy}>
            {busy ? "Firmando tu pagaré…" : "Firmar mi pagaré"}
          </Button>
          <button
            type="button"
            className="l-link"
            style={{ background: "transparent", border: 0, fontSize: 12, textAlign: "center", padding: "6px 0", cursor: "pointer" }}
            onClick={() => router.push("/app")}
          >
            Ahora no
          </button>
        </div>
      </Screen>
    );
  }

  // ── 19_3065-50266: Invitado · Welcome ──
  const shareWelcome = () => {
    const text = `Ya soy parte de ${invitation.householdName} en LUFT y empecé a construir mi historial financiero.`;
    if (typeof navigator !== "undefined" && navigator.share) {
      void navigator.share({ title: "LUFT Familia", text }).catch(() => undefined);
    } else if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(text).catch(() => undefined);
    }
  };

  return (
    <Celebration
      badge="Insignia desbloqueada: Primer paso"
      title={`¡Bienvenido, ${firstWord(fullName)}!`}
      text={`Ya eres parte de ${invitation.householdName}. Tu primera cuota pagada se reporta el ${shortDate(firstReportDate)}.`}
      duoStats={[
        { label: "NIVEL", value: 1, icon: "verified_user_fill", tone: "blue" },
        { label: "1ª CUOTA", value: shortDate(firstReportDate), icon: "calendar_today", tone: "amber" },
      ]}
      barLabel="Nivel 1 → Nivel 2"
      barText="0 / 200 XP"
      barValue={0}
      next={{ label: "TU PRIMERA MISIÓN", text: "Una lección de 3 minutos · +20 XP", icon: "school" }}
    >
      <Button variant="white" arrow href="/app/familia">
        Ir a mi hogar
      </Button>
      <button type="button" className="l-share-foot" onClick={shareWelcome}>
        <Icon name="ios_share" size={14} />
        <span>Compartir mi logro</span>
      </button>
    </Celebration>
  );
}
