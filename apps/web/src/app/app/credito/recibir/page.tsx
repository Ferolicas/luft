"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLuft } from "@/components/luft/shell";
import { Button, Card, Field, Header, Icon, OptionCard, Screen, Tip } from "@/components/luft/ui";
import { api, errorMessage, money } from "@/lib/api";

type Method = "NEQUI" | "SAVINGS" | "DAVIPLATA";

export default function ReceiveMoneyPage() {
  const router = useRouter();
  const { data, reload } = useLuft();
  const [method, setMethod] = useState<Method>("NEQUI");
  const [phone, setPhone] = useState("");
  const [bank, setBank] = useState("");
  const [accountLast4, setAccountLast4] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");

  useEffect(() => {
    api<{ payout: { method: Method; bank?: string; accountLast4?: string; phone?: string } | null }>("/luft/payout")
      .then((res) => { if (res.payout) setMethod(res.payout.method); })
      .catch(() => undefined);
  }, []);

  const creditAmount = data.credit?.amountCOP ?? null;
  const moduleCount = data.learning.length;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setFailure(""); setMessage("");
    try {
      const result = await api<{ message: string }>("/luft/payout", {
        method: "PUT",
        body: JSON.stringify(method === "SAVINGS" ? { method, bank, accountLast4 } : { method, phone }),
      });
      await reload();
      setMessage(result.message);
    } catch (cause) {
      setFailure(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Header back="/app/credito" title="Recibe tu dinero" subtitle="Tu crédito y tu programa, listos" />
      <form className="l-body" onSubmit={submit}>
        <Card>
          <span className="l-overline" style={{ color: "var(--l-n-600)" }}>VAS A RECIBIR</span>
          <div className="l-big-number">{creditAmount ? money(creditAmount) : "Según tu crédito"}</div>
          <span className="l-small">Desembolso de tu crédito · COP</span>
          {failure ? (
            <div className="l-tip red" role="alert">
              <Icon name="warning" size={22} />
              <div><strong>No pudimos guardar tu medio</strong>{failure}</div>
            </div>
          ) : (
            <div className="l-tip green">
              <Icon name="check_circle_fill" size={22} />
              <div>{moduleCount > 0 ? `Tu programa de ${moduleCount} módulos se activa con tu crédito` : "Tu programa educativo se activa con tu crédito"}</div>
            </div>
          )}
        </Card>

        <strong style={{ fontSize: 16, fontWeight: 500 }}>¿Dónde recibes tu dinero?</strong>
        <div className="l-stack" role="radiogroup" aria-label="Dónde recibes tu dinero" style={{ gap: 8 }}>
          <OptionCard icon="smartphone" title="Nequi" description="Llega en minutos a tu billetera" selected={method === "NEQUI"} onSelect={() => setMethod("NEQUI")} />
          <OptionCard icon="account_balance" title="Cuenta de ahorros" description="En cualquier banco de Colombia" selected={method === "SAVINGS"} onSelect={() => setMethod("SAVINGS")} />
          <OptionCard icon="account_balance_wallet" title="Daviplata" description="Billetera digital" selected={method === "DAVIPLATA"} onSelect={() => setMethod("DAVIPLATA")} />
        </div>

        <Card>
          {method === "SAVINGS" ? (
            <>
              <Field label="Banco" valid={bank.trim().length >= 2}><input value={bank} onChange={(e) => setBank(e.target.value)} placeholder="Ej: Bancolombia, Davivienda" required /></Field>
              <Field label="Últimos 4 dígitos de la cuenta" valid={/^\d{4}$/.test(accountLast4)}><input inputMode="numeric" maxLength={4} value={accountLast4} onChange={(e) => setAccountLast4(e.target.value.replace(/\D/g, ""))} placeholder="1234" required /></Field>
            </>
          ) : (
            <Field label="Celular de la billetera" hint="Solo usamos los 10 dígitos para registrar tu preferencia." valid={/^3\d{9}$/.test(phone.replace(/\D/g, ""))}>
              <input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="300 000 0000" required />
            </Field>
          )}
        </Card>

        {message && (
          <Tip tone="green" icon="check_circle" title="Preferencia guardada">
            {message} <button type="button" className="l-link-button" style={{ fontSize: 13 }} onClick={() => router.push("/app/credito")}>Continuar con mi solicitud</button>
          </Tip>
        )}

        <div className="l-footer" style={{ margin: "auto -16px -24px" }}>
          <Button type="submit" disabled={busy}>
            {busy ? "Guardando…" : failure ? "Reintentar desembolso" : creditAmount ? `Recibir ${money(creditAmount)}` : "Guardar preferencia"}
          </Button>
          <small><Icon name="lock" size={12} /> Tus cuotas las pagas desde la app con PSE o Nequi</small>
        </div>
      </form>
    </Screen>
  );
}
