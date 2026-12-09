"use client";

import { startAuthentication } from "@simplewebauthn/browser";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { DOCUMENT_TYPES, isFamilyGoal, isYouthGoal, type DocumentType } from "@/lib/experience";
import { INSTITUTIONS } from "@/lib/institutions";
import {
  calculateAgeYears,
  formatBirthDateInput,
  MAX_YOUTH_AGE,
  MIN_ADULT_AGE,
  parseBirthDate,
  pendingClassification,
  rememberBureauConsent,
  rememberStudies,
  replaceClassification,
  syncAfterSignup,
} from "@/lib/journey";
import { homeFor } from "@/lib/admin/nav";
import { pendingInvitation } from "@/lib/v2/api";
import { FamilySetupWizard, type CreatorIdentity } from "./family-setup";
import { Alert, Button, Card, Checkbox, ColombiaFlag, Field, Header, Icon, Luft, Screen, Segmented, Tip } from "./ui";

interface Session { user?: { role?: string } }
interface Verification { challengeId: string; delivery: string; testCode?: string }
/** El inicio de sesión puede pedir un paso más: el código del correo o validar el celular. */
type LoginResult = Session & { next?: "two_factor" | "verify_phone"; challengeId?: string; destination?: string; verification?: Verification };
const CODE = /^\d{6}$/;

type Passkey = Parameters<typeof startAuthentication>[0]["optionsJSON"];

export function LoginScreen() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [show, setShow] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [twoFactor, setTwoFactor] = useState<{ challengeId: string; destination: string } | null>(null);
  const [code, setCode] = useState("");
  /** `null` significa que falta un paso y todavía no hay sesión. */
  async function run(action: () => Promise<string | null>) {
    setBusy(true); setError("");
    try { const role = await action(); if (role === null) return; const invitation = pendingInvitation(); router.push(invitation && role === "USER" ? `/invitacion/${encodeURIComponent(invitation)}` : homeFor(role)); router.refresh(); } catch (cause) { setError(errorMessage(cause)); } finally { setBusy(false); }
  }
  const signIn = () => run(async () => {
    const result = await api<LoginResult>("/auth/login", { method: "POST", body: JSON.stringify({ identifier, password }) });
    if (result.next === "two_factor" && result.challengeId) { setTwoFactor({ challengeId: result.challengeId, destination: result.destination ?? "tu correo" }); setCode(""); return null; }
    if (result.next === "verify_phone" && result.verification) { sessionStorage.setItem("luft_verification", JSON.stringify(result.verification)); router.push(`/verificar?delivery=${result.verification.delivery}`); return null; }
    return result.user?.role ?? "USER";
  });
  const submit = (event: FormEvent) => { event.preventDefault(); void signIn(); };
  const verify = (event: FormEvent) => { event.preventDefault(); if (!twoFactor) return; void run(async () => (await api<Session>("/auth/login/verify", { method: "POST", body: JSON.stringify({ challengeId: twoFactor.challengeId, code }) })).user?.role ?? "USER"); };
  const passkey = () => {
    if (!identifier) return setError("Escribe primero tu usuario o correo.");
    void run(async () => {
      const first = await api<{ challengeId: string; options: Passkey }>("/auth/passkeys/authentication-options", { method: "POST", body: JSON.stringify({ identifier }) });
      const response = await startAuthentication({ optionsJSON: first.options });
      return (await api<Session>("/auth/passkeys/authentication-verification", { method: "POST", body: JSON.stringify({ challengeId: first.challengeId, response }) })).user?.role ?? "USER";
    });
  };
  if (twoFactor) return (
    <Screen>
      <Header back onBack={() => { setTwoFactor(null); setError(""); }} title="Confirma que eres tú" subtitle={`Enviamos un código de seis dígitos a ${twoFactor.destination}.`} />
      <form className="l-body" onSubmit={verify}>
        <Card>
          {error && <Alert>{error}</Alert>}
          <Field label="Código de 6 dígitos" valid={CODE.test(code)}><input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="000000" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} required autoFocus /></Field>
        </Card>
        <Tip lufty title="¿No llegó?">Revisa la carpeta de correo no deseado. El código vence en 10 minutos.</Tip>
        <div className="l-footer" style={{ margin: "auto -16px -24px" }}>
          <Button type="submit" arrow disabled={busy}>{busy ? "Verificando…" : "Verificar y entrar"}</Button>
          <Button variant="secondary" onClick={() => void signIn()} disabled={busy}>Enviar otro código</Button>
        </div>
      </form>
    </Screen>
  );
  return (
    <Screen>
      <Header back="/" title="Qué bueno verte de nuevo" subtitle="Continúa construyendo tu historial." />
      <form className="l-body" onSubmit={submit}>
        <Card>
          {error && <Alert>{error}</Alert>}
          <Field label="Correo o usuario"><input name="identifier" autoComplete="username" value={identifier} onChange={(event) => setIdentifier(event.target.value)} required /></Field>
          <Field label="Contraseña" trailing={<button type="button" onClick={() => setShow(!show)} aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}><Icon name="visibility" /></button>}>
            <input name="password" type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </Field>
          <Link href="/recuperar" className="l-link" style={{ fontSize: 14, justifySelf: "end" }}>¿Olvidaste tu contraseña?</Link>
        </Card>
        <Tip lufty title="Entra sin contraseña">Si registraste una llave de acceso, usa tu huella, rostro o PIN.</Tip>
        <div className="l-footer" style={{ margin: "auto -16px -24px" }}>
          <Button type="submit" arrow disabled={busy}>{busy ? "Entrando…" : "Entrar"}</Button>
          <Button variant="secondary" icon="lock" onClick={passkey} disabled={busy}>Usar llave de acceso</Button>
          <small>¿Aún no tienes cuenta? <Link className="l-link" href="/empezar">Empieza aquí</Link></small>
        </div>
      </form>
    </Screen>
  );
}

/** The four checks the API enforces; the strength meter counts them one by one. */
const CHECKS = [(value: string) => value.length >= 12, (value: string) => /\d/.test(value), (value: string) => /[A-Z]/.test(value), (value: string) => /[a-z]/.test(value)];
/** What the person reads: three requirements that always fit on one line. */
const RULES = [
  { label: "12+ caracteres", test: CHECKS[0] },
  { label: "Un número", test: CHECKS[1] },
  { label: "Mayúscula y minúscula", test: (value: string) => CHECKS[2](value) && CHECKS[3](value) },
];
const STRENGTH = ["Muy débil", "Débil", "Aceptable", "Casi", "Segura"];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function RegisterScreen() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [redirectNotice, setRedirectNotice] = useState("");
  const [mode, setMode] = useState<"closed" | "invite" | "public">("invite");
  const [show, setShow] = useState(false);
  const [terms, setTerms] = useState(false);
  const [bureau, setBureau] = useState(false);
  const [youth, setYouth] = useState(false);
  const [family, setFamily] = useState(false);
  const [familySetupReady, setFamilySetupReady] = useState(false);
  const [savedCreator, setSavedCreator] = useState<CreatorIdentity | null>(null);
  const [documentType, setDocumentType] = useState<DocumentType>("CC");
  const [notStudying, setNotStudying] = useState(false);
  const [institution, setInstitution] = useState("");
  const [institutionQuery, setInstitutionQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [gpa, setGpa] = useState("");
  const [form, setForm] = useState({ fullName: "", birthDate: "", document: "", phone: "", email: "", password: "", inviteCode: "" });
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value }));

  useEffect(() => {
    api<{ mode: "closed" | "invite" | "public" }>("/auth/registration-settings").then((result) => setMode(result.mode)).catch(() => undefined);
    const pending = pendingClassification();
    const isFam = isFamilyGoal(pending.goal);
    setYouth(isYouthGoal(pending.goal));
    setFamily(isFam);
    try {
      const params = new URLSearchParams(window.location.search);
      const rawCreator = sessionStorage.getItem("luft_family_signup");
      if (params.get("paso") === "4" || (isFam && rawCreator && params.get("paso") === "4")) {
        if (rawCreator) setSavedCreator(JSON.parse(rawCreator) as CreatorIdentity);
        setFamily(true);
        setFamilySetupReady(true);
      }
    } catch {
      /* ignore */
    }
  }, []);

  if (familySetupReady) {
    return (
      <FamilySetupWizard
        creator={
          savedCreator ?? {
            fullName: form.fullName || "Titular",
            birthDate: parseBirthDate(form.birthDate) ?? undefined,
            documentType,
            document: form.document,
          }
        }
        stepOffset={3}
        totalSteps={7}
        onBackFromStart={() => router.push("/app/familia")}
        onComplete={() => router.push("/app/familia")}
      />
    );
  }

  const passed = CHECKS.filter((test) => test(form.password)).length;
  const totalDisplayedSteps = family ? 7 : youth ? 4 : 3;
  const accountSteps = youth ? 4 : 3;
  const contactStep = youth ? 3 : 2;
  const passwordStep = youth ? 4 : 3;
  const birthIso = parseBirthDate(form.birthDate);
  const ageYears = birthIso ? calculateAgeYears(birthIso) : null;
  const birthDateValid = Boolean(birthIso) && (ageYears ?? 0) >= MIN_ADULT_AGE;
  const birthDateUnderage = Boolean(birthIso) && (ageYears ?? 18) < MIN_ADULT_AGE;
  const gpaValue = gpa.trim() ? Number(gpa.replace(",", ".")) : null;
  const gpaValid = gpaValue == null || (Number.isFinite(gpaValue) && gpaValue >= 0 && gpaValue <= 5);
  const studiesValid = notStudying || institution.trim().length >= 2;
  const matches = INSTITUTIONS.filter((name) => {
    const q = institutionQuery.trim().toLowerCase();
    return q.length === 0 ? dropdownOpen : name.toLowerCase().includes(q);
  }).slice(0, 6);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (step === 1) {
      if (!birthIso) return setError("Ingresa tu fecha de nacimiento válida en formato DD/MM/AAAA.");
      if ((ageYears ?? 0) < MIN_ADULT_AGE) return setError("Debes tener al menos 18 años para registrarte en LUFT.");
      if (youth && (ageYears ?? 0) > MAX_YOUTH_AGE) {
        replaceClassification({ goal: "IMPROVE_SCORE", creditExperience: "NONE" });
        setYouth(false);
        setError("");
        setRedirectNotice("LUFT Jóvenes es exclusivo para personas entre 18 y 25 años. Te redirigimos automáticamente a LUFT Senior.");
        setStep(2);
        return;
      }
    }
    if (step < accountSteps) {
      if (youth && step === 2) {
        if (!studiesValid) return setError("Escribe tu institución o marca que no estás estudiando.");
        if (!gpaValid) return setError("Escribe un promedio entre 0,0 y 5,0. Ejemplo: 4,5");
        rememberStudies({ notStudying, institution: notStudying ? "" : institution.trim(), gpa: gpaValue, documentType });
      }
      setError("");
      return setStep(step + 1);
    }
    if (!birthIso || (ageYears ?? 0) < MIN_ADULT_AGE) {
      setStep(1);
      return setError("Revisa tu fecha de nacimiento (debes tener al menos 18 años).");
    }
    if (passed < CHECKS.length) return setError("Tu contraseña aún no cumple todos los requisitos.");
    setBusy(true); setError("");
    try {
      const cleanDoc = form.document.replace(/\D/g, "");
      const result = await api<{ verification: Verification }>("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          birthDate: birthIso,
          documentType,
          document: cleanDoc,
          phone: `+57${form.phone.replace(/\D/g, "")}`,
          email: form.email.trim(),
          password: form.password,
          inviteCode: form.inviteCode || undefined,
          consentAccepted: true,
          consentVersion: "2026-09-01-restaurar",
        }),
      });
      sessionStorage.setItem("luft_verification", JSON.stringify(result.verification));
      if (family) {
        sessionStorage.setItem(
          "luft_family_signup",
          JSON.stringify({
            fullName: form.fullName.trim(),
            birthDate: birthIso,
            documentType,
            document: cleanDoc,
          } satisfies CreatorIdentity),
        );
      }
      rememberBureauConsent(youth ? false : bureau);
      try { (window as unknown as { restaurarTrack?: (name: string, meta?: Record<string, string>) => void }).restaurarTrack?.("lead", { form: "registro" }); } catch { /* la analítica nunca rompe el formulario */ }
      router.push(`/verificar?delivery=${result.verification.delivery}`);
    } catch (cause) { setError(errorMessage(cause)); } finally { setBusy(false); }
  }

  const heads: Array<[React.ReactNode, React.ReactNode]> = youth
    ? [
        ["Comencemos por conocerte", "Escribe tus datos como en tu documento."],
        ["Cuéntanos de tus estudios", "Así adaptamos tus lecciones a tu momento."],
        ["¿Cómo te contactamos?", "Ingresa tu número de celular para mantenernos en contacto contigo"],
        ["Protege tu cuenta", <>Crea una contraseña segura <br className="l-br-m" />y revisa las autorizaciones.</>],
      ]
    : [
        ["Comencemos por conocerte", "Escribe tus datos como en tu documento."],
        ["¿Cómo te contactamos?", "Ingresa tu número de celular para mantenernos en contacto contigo"],
        ["Protege tu cuenta", <>Crea una contraseña segura <br className="l-br-m" />y revisa las autorizaciones.</>],
      ];
  const head = heads[step - 1];
  return (
    <Screen>
      <Header back onBack={() => (step === 1 ? router.push("/empezar") : setStep(step - 1))} progress={(step / totalDisplayedSteps) * 100} step={`Paso ${step} de ${totalDisplayedSteps}`} title={head[0]} subtitle={head[1]} />
      <form className="l-body" onSubmit={submit}>
        {mode === "closed" && <Alert type="warning">El registro está temporalmente cerrado.</Alert>}
        {redirectNotice && <Alert type="info">{redirectNotice}</Alert>}
        {step === 1 && <>
          <Card>
            <Field label="Nombre completo" valid={form.fullName.trim().length >= 3}><input name="fullName" autoComplete="name" placeholder="Ej: Camila Andrea Rojas" value={form.fullName} onChange={set("fullName")} minLength={3} maxLength={160} required /></Field>
            <Field
              label="Fecha de nacimiento"
              valid={birthDateValid}
              invalid={birthDateUnderage}
              hint={
                birthDateUnderage
                  ? "Debes tener al menos 18 años para registrarte en LUFT."
                  : youth && ageYears !== null && ageYears > MAX_YOUTH_AGE
                    ? `Tienes ${ageYears} años. Al continuar te llevaremos automáticamente a LUFT Senior (Jóvenes es de 18 a 25 años).`
                    : undefined
              }
            >
              <input
                name="birthDate"
                inputMode="numeric"
                autoComplete="bday"
                placeholder="DD/MM/AAAA"
                maxLength={10}
                value={form.birthDate}
                onChange={(event) => setForm((current) => ({ ...current, birthDate: formatBirthDateInput(event.target.value) }))}
                required
              />
            </Field>
            <div className="l-stack" style={{ gap: 8 }}>
              <span className="l-small">Tipo de documento</span>
              <Segmented<DocumentType> label="Tipo de documento" value={documentType} onChange={setDocumentType} options={DOCUMENT_TYPES.map((item) => ({ value: item.value, label: item.label }))} />
            </div>
            <Field label="Número de documento" valid={/^\d{6,12}$/.test(form.document.replace(/\D/g, ""))}><input name="document" inputMode="numeric" placeholder="Tu número sin puntos" value={form.document} onChange={set("document")} pattern="[0-9. ]{6,15}" required /></Field>
          </Card>
          <Tip lufty title="Hola, soy Lufty">Tu fecha de nacimiento confirma tu identidad.</Tip>
        </>}
        {youth && step === 2 && <>
          <Card>
            {!notStudying && <div className="l-stack" style={{ gap: 8 }}>
              <Field label="Universidad o colegio" valid={institution.trim().length >= 2} trailing={<Icon name={dropdownOpen ? "keyboard_arrow_down" : "chevron_right"} />}>
                <input
                  value={institutionQuery || institution}
                  onFocus={() => setDropdownOpen(true)}
                  onChange={(event) => { setInstitutionQuery(event.target.value); setInstitution(event.target.value); setDropdownOpen(true); }}
                  placeholder="Busca tu universidad o colegio"
                  autoComplete="organization"
                />
              </Field>
              {dropdownOpen && matches.length > 0 && (
                <div className="l-dropdown-menu" role="listbox" aria-label="Instituciones">
                  {matches.map((name) => {
                    const selected = institution === name;
                    return (
                      <button type="button" key={name} role="option" aria-selected={selected} onClick={() => { setInstitution(name); setInstitutionQuery(""); setDropdownOpen(false); }}>
                        <span>{name}</span>
                        {selected && <Icon name="check" size={18} />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>}
            <Field label="Promedio académico (opcional)" hint={gpaValid ? "Usa el de tu último semestre o periodo, de 0,0 a 5,0." : "Escribe un promedio entre 0,0 y 5,0. Ejemplo: 4,5"} valid={gpa !== "" && gpaValid} invalid={!gpaValid}>
              <input inputMode="decimal" placeholder="Ej: 4,2" value={gpa} onChange={(event) => setGpa(event.target.value)} />
            </Field>
            <Checkbox checked={notStudying} onChange={(value) => { setNotStudying(value); if (value) { setInstitution(""); setInstitutionQuery(""); setDropdownOpen(false); } }}>No estoy estudiando en este momento</Checkbox>
          </Card>
          <Tip lufty title="Hola, soy Lufty">{gpaValid ? "¿No tienes tu promedio a la mano? Déjalo vacío: puedes agregarlo luego desde tu perfil." : "Si no tienes tu promedio a la mano, deja el campo vacío y agrégalo luego desde tu perfil."}</Tip>
        </>}
        {step === contactStep && <>
          <Card>
            <Field label="Número de celular" prefix={<><ColombiaFlag />+57</>} hint={<span className="l-sr">Celular colombiano de 10 dígitos que empieza por 3. El prefijo +57 ya está incluido.</span>} valid={/^3\d{9}$/.test(form.phone.replace(/\D/g, ""))}><input name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="300 123 4567" value={form.phone} onChange={set("phone")} pattern="3[0-9 ]{9,12}" title="Escribe un celular colombiano de 10 dígitos que empiece por 3." required /></Field>
            <Field label="Correo electrónico" valid={EMAIL.test(form.email)}><input name="email" type="email" autoComplete="email" placeholder="tucorreo@ejemplo.com" value={form.email} onChange={set("email")} required /></Field>
          </Card>
          <Tip lufty title="Privacidad">Nunca compartiremos tu número ni tu correo con terceros.</Tip>
        </>}
        {step === passwordStep && <>
          <Card>
            <Field label="Contraseña" trailing={<button type="button" onClick={() => setShow(!show)} aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}><Icon name="visibility" /></button>}>
              <input name="password" type={show ? "text" : "password"} autoComplete="new-password" value={form.password} onChange={set("password")} minLength={12} maxLength={128} required />
            </Field>
            <div className="l-strength" aria-live="polite">{CHECKS.map((_, index) => <i key={index} className={index < passed ? "on" : ""} />)}<span>{form.password ? STRENGTH[passed] : ""}</span></div>
            <div className="l-rules-box"><div className="l-rules">{RULES.map((rule) => <span key={rule.label} className={rule.test(form.password) ? "ok" : ""}><Icon name="check" size={14} />{rule.label}</span>)}</div></div>
            {mode === "invite" && <Field label="Código de acceso para pruebas" hint="Durante el piloto el registro es por invitación."><input name="inviteCode" autoComplete="off" value={form.inviteCode} onChange={set("inviteCode")} required /></Field>}
            <hr className="l-divider" />
            <Checkbox checked={terms} onChange={setTerms} required>Acepto los <Link className="l-link" href="/legal/terminos" target="_blank">Términos y Condiciones</Link> y autorizo a Tureporte S.A.S., responsable de LUFT, el tratamiento de mis datos según su <a className="l-link" href="https://restaurar.co/privacy" target="_blank" rel="noreferrer">Política de tratamiento de datos</a>.</Checkbox>
            {!youth && <Checkbox checked={bureau} onChange={setBureau}>Autorizo la consulta de mi historial en Datacrédito y TransUnion.</Checkbox>}
          </Card>
          <Tip lufty title="Sin impacto en tu puntaje">Consultar tu historial con <Luft /> no tiene costo.</Tip>
        </>}
        {error && <Alert>{error}</Alert>}
        <div className="l-footer" style={{ margin: "auto -16px -24px" }}>
          <Button type="submit" arrow disabled={busy || mode === "closed" || (step === passwordStep && !terms) || (youth && step === 2 && (!studiesValid || !gpaValid))}>{step < passwordStep ? "Continuar" : busy ? "Creando tu cuenta…" : "Crear mi cuenta"}</Button>
          <small>{step === contactStep ? "Puedes cambiar estos datos después" : <>¿Ya tienes cuenta? <Link className="l-link" href="/login">Inicia sesión</Link></>}</small>
        </div>
      </form>
    </Screen>
  );
}

export function VerifyScreen() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [testCode, setTestCode] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const stored = sessionStorage.getItem("luft_verification");
    if (!stored) return;
    const verification = JSON.parse(stored) as { testCode?: string };
    setTestCode(verification.testCode ?? ""); setCode(verification.testCode ?? "");
  }, []);
  async function resend() {
    const stored = sessionStorage.getItem("luft_verification");
    if (!stored) return setError("Inicia sesión con tu usuario y contraseña para recibir un código nuevo.");
    setBusy(true); setError(""); setNotice("");
    try {
      const { challengeId } = JSON.parse(stored) as { challengeId: string };
      const result = await api<{ verification: Verification }>("/auth/verify-phone/resend", { method: "POST", body: JSON.stringify({ challengeId }) });
      sessionStorage.setItem("luft_verification", JSON.stringify(result.verification));
      setTestCode(result.verification.testCode ?? ""); setCode(result.verification.testCode ?? "");
      setNotice("Te enviamos un código nuevo por SMS.");
    } catch (cause) { setError(errorMessage(cause)); } finally { setBusy(false); }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    const stored = sessionStorage.getItem("luft_verification");
    if (!stored) return setError("Inicia sesión con tu usuario y contraseña para recibir un código nuevo.");
    const { challengeId } = JSON.parse(stored) as { challengeId: string };
    setBusy(true); setError("");
    try {
      await api("/auth/verify-phone", { method: "POST", body: JSON.stringify({ challengeId, code }) });
      sessionStorage.removeItem("luft_verification");
      const pending = pendingClassification();
      const isFamilySignup = isFamilyGoal(pending?.goal) || Boolean(sessionStorage.getItem("luft_family_signup"));
      if (isFamilySignup) {
        router.push("/registro?paso=4");
        return;
      }
      await syncAfterSignup();
      const invitation = pendingInvitation();
      const isYouth = isYouthGoal(pending?.goal);
      router.push(invitation ? `/invitacion/${encodeURIComponent(invitation)}` : isYouth ? "/app" : "/app/puntaje");
    } catch (cause) { setError(errorMessage(cause)); } finally { setBusy(false); }
  }
  return (
    <Screen>
      <Header back="/registro" title="Confirma que eres tú" subtitle="Enviamos un código de seis dígitos por SMS al celular que registraste." />
      <form className="l-body" onSubmit={submit}>
        <Card>
          {error && <Alert>{error}</Alert>}
          {notice && <Alert type="success">{notice}</Alert>}
          {testCode && <Alert type="info">Código temporal del piloto: <strong>{testCode}</strong>.</Alert>}
          <Field label="Código de 6 dígitos" valid={/^\d{6}$/.test(code)}><input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="000000" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} required autoFocus /></Field>
        </Card>
        <Tip lufty title="¿No llegó?">El SMS puede tardar hasta un minuto. Si no llega, pide otro código.</Tip>
        <div className="l-footer" style={{ margin: "auto -16px -24px" }}>
          <Button type="submit" arrow disabled={busy}>{busy ? "Verificando…" : "Verificar y continuar"}</Button>
          <Button variant="secondary" onClick={() => void resend()} disabled={busy}>Enviar otro código</Button>
        </div>
      </form>
    </Screen>
  );
}

export function RecoveryScreen() {
  const router = useRouter();
  const [challengeId, setChallengeId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [delivery, setDelivery] = useState("");
  async function request(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    try { const result = await api<{ challengeId: string; delivery: string }>("/auth/password-reset/request", { method: "POST", body: JSON.stringify({ identifier: form.get("identifier") }) }); setChallengeId(result.challengeId); setDelivery(result.delivery); } catch (cause) { setError(errorMessage(cause)); } finally { setBusy(false); }
  }
  async function reset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    try { await api("/auth/password-reset/verify", { method: "POST", body: JSON.stringify({ challengeId, code: form.get("code"), password: form.get("password") }) }); router.push("/login"); } catch (cause) { setError(errorMessage(cause)); } finally { setBusy(false); }
  }
  return (
    <Screen>
      <Header back="/login" title="Recupera tu acceso" subtitle="Te enviaremos un código al correo de tu cuenta antes de aceptar una contraseña nueva." />
      <form className="l-body" onSubmit={challengeId ? reset : request} key={challengeId ? "reset" : "request"}>
        <Card>
          {error && <Alert>{error}</Alert>}
          {delivery === "configuration_required" && <Alert type="warning">El envío de correos no está disponible en este momento; intenta de nuevo más tarde.</Alert>}
          {challengeId && delivery !== "configuration_required" && <Alert type="info">Si la cuenta existe, enviamos un código a su correo. Revisa también el correo no deseado.</Alert>}
          {!challengeId ? <Field label="Correo o usuario"><input name="identifier" autoComplete="username" required /></Field> : <>
            <Field label="Código de 6 dígitos"><input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required /></Field>
            <Field label="Contraseña nueva" hint="Mínimo 12 caracteres, con mayúscula, minúscula y número."><input name="password" type="password" autoComplete="new-password" minLength={12} required /></Field>
          </>}
        </Card>
        <div className="l-footer" style={{ margin: "auto -16px -24px" }}><Button type="submit" arrow disabled={busy}>{!challengeId ? (busy ? "Solicitando…" : "Enviar código") : busy ? "Actualizando…" : "Cambiar contraseña"}</Button></div>
      </form>
    </Screen>
  );
}
