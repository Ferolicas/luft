"use client";

import { useEffect, useState } from "react";
import { useLuft } from "@/components/luft/shell";
import { Alert, Button, Card, Field, Header, OptionCard, Screen, Tip } from "@/components/luft/ui";
import { api, errorMessage, money } from "@/lib/api";

type Method = "NEQUI" | "DAVIPLATA" | "SAVINGS";

/** Preferencia de desembolso. El producto de servicio no gira plata: se dice con claridad. */
export default function ReceivePage() {
  const { data } = useLuft();
  const [method, setMethod] = useState<Method>("NEQUI");
  const [phone, setPhone] = useState("");
  const [bank, setBank] = useState("");
  const [last4, setLast4] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [saved, setSaved] = useState("");
  const amount = data.credit?.amountCOP;
  useEffect(() => {
    api<{ payout: { method: Method } | null }>("/luft/payout").then((result) => { if (result.payout) setMethod(result.payout.method); }).catch(() => undefined);
  }, []);

  async function save() {
    setBusy(true); setFailure(""); setSaved("");
    try {
      const result = await api<{ message: string }>("/luft/payout", { method: "PUT", body: JSON.stringify({ method, phone, bank, accountLast4: last4 }) });
      setSaved(result.message);
    } catch (cause) { setFailure(errorMessage(cause)); } finally { setBusy(false); }
  }

  return (
    <Screen>
      <Header back="/app/credito" title="Recibe tu dinero" subtitle="Tu crédito y tu programa, listos" />
      <div className="l-body">
        <Card>
          <span className="l-overline">Vas a activar</span>
          <div className="l-big-number">{amount ? money(amount) : "Tu programa"}</div>
          <p className="l-muted">El crédito vigente financia el servicio LUFT. No hay un giro a Nequi, Daviplata ni a una cuenta, y esta pantalla no envía dinero.</p>
        </Card>
        <div className="l-stack" role="radiogroup" aria-label="Dónde prefieres recibir dinero cuando un producto con giro exista">
          <OptionCard icon="smartphone" title="Nequi" description="Billetera. Guardamos solo los últimos 4 del celular." selected={method === "NEQUI"} onSelect={() => setMethod("NEQUI")} />
          <OptionCard icon="account_balance" title="Cuenta de ahorros" description="Banco y últimos 4 dígitos. Nunca el número completo." selected={method === "SAVINGS"} onSelect={() => setMethod("SAVINGS")} />
          <OptionCard icon="payments" title="Daviplata" description="Billetera digital. Guardamos solo los últimos 4 del celular." selected={method === "DAVIPLATA"} onSelect={() => setMethod("DAVIPLATA")} />
        </div>
        {method === "SAVINGS" ? (
          <Card>
            <Field label="Banco"><input value={bank} onChange={(event) => setBank(event.target.value)} maxLength={80} required /></Field>
            <Field label="Últimos 4 dígitos" hint="No escribas el número completo."><input inputMode="numeric" value={last4} onChange={(event) => setLast4(event.target.value.replace(/\D/g, "").slice(0, 4))} pattern="\d{4}" required /></Field>
          </Card>
        ) : (
          <Card><Field label="Celular de la billetera" prefix="+57"><input inputMode="numeric" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="300 123 4567" /></Field></Card>
        )}
        {failure && <Alert>{failure}</Alert>}
        {saved && <Tip tone="green" icon="check_circle" title="Preferencia guardada">{saved}</Tip>}
        <Button onClick={save} disabled={busy}>{busy ? "Guardando…" : saved ? "Actualizar preferencia" : "Guardar y seguir"}</Button>
        <Button variant="secondary" href="/app/credito">Ver mi solicitud</Button>
        <p className="l-fine">Tus cuotas se pagan en la app con PSE. Nequi y tarjeta débito siguen como próximamente.</p>
      </div>
    </Screen>
  );
}
