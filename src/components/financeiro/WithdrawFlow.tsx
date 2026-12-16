import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Check, Eye, EyeOff, Loader2, LockKeyhole, ShieldCheck } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { maskBRL, parseBRL } from "@/components/seller-ui/money";
import { WithdrawDestinationPicker, getPixKeyLabel, getPixKeyMeta, type WithdrawPixKey } from "./WithdrawDestinationPicker";
import { fmtBRL, shown } from "./vz";

/** O que vai para `sensitive-financial-action` (o mesmo formato de sempre). */
export type WithdrawPayload = { amount: number; withdrawal_type: "pix" | "pix_copy_paste"; pix_key_id?: string; pix_copy_paste_code?: string };

const QUICK_FILLS = [
  { label: "25%", pct: 0.25 },
  { label: "50%", pct: 0.5 },
  { label: "Tudo", pct: 1 },
] as const;
const STEPS = ["Valor", "Destino", "Confirmação"] as const;
const PASSWORD_MIN = 6;

interface WithdrawFlowProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  balance: number;
  balanceUnknown: boolean;
  fee: number;
  hidden: boolean;
  pixKeys: WithdrawPixKey[];
  /** Envia o pedido com a senha. Devolve a mensagem de erro, ou null quando deu certo. */
  onConfirm: (payload: WithdrawPayload, password: string) => Promise<string | null>;
}

/**
 * Pedido de saque em três etapas no mesmo diálogo: quanto, para onde e a confirmação com a senha.
 * As regras são as de antes: o valor tem que ser maior que a taxa e caber no saldo disponível, o destino é uma
 * chave salva ou um código Copia e Cola completo, e quem aceita o pedido é o servidor (senha conferida lá).
 */
export function WithdrawFlow({ open, onOpenChange, balance, balanceUnknown, fee, hidden, pixKeys, onConfirm }: WithdrawFlowProps) {
  const [step, setStep] = useState(0);
  const [amount, setAmount] = useState("");
  const [pickedKey, setPickedKey] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);
  const passRef = useRef<HTMLInputElement>(null);

  // Abriu: começa do zero, com a primeira chave já escolhida. Fechou: a senha some.
  useEffect(() => {
    if (open) {
      setStep(0); setError(null); setPassword(""); setShowPass(false);
      setPickedKey((k) => k || pixKeys[0]?.id || "");
    } else {
      setPassword("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só na troca de aberto/fechado
  }, [open]);
  useEffect(() => { if (open && step === 2) passRef.current?.focus(); }, [open, step]);

  const value = parseBRL(amount);
  const net = value > fee ? value - fee : 0;
  const key = pixKeys.find((k) => k.id === pickedKey);
  const destination = pickedKey === "copy_paste"
    ? { kind: "Pix Copia e Cola", value: code.trim() ? `${code.trim().slice(0, 18)}…` : "Código avulso" }
    : key ? { kind: `Chave ${getPixKeyMeta(key.key_type).label}`, value: getPixKeyLabel(key) } : null;

  const checkStep = (s: number): string | null => {
    if (s === 0) {
      if (!value || value <= fee) return `O valor precisa ser maior que a taxa de saque (${fmtBRL(fee)}).`;
      if (value > balance) return "Saldo insuficiente";
    }
    if (s === 1) {
      if (!pickedKey) return "Selecione uma chave PIX ou use Copia e Cola";
      if (pickedKey === "copy_paste" && code.trim().length < 20) return "Cole o código PIX Copia e Cola completo";
    }
    return null;
  };

  const next = () => {
    const problem = checkStep(step);
    setError(problem);
    if (problem) { if (step === 0) amountRef.current?.focus(); return; }
    setStep((s) => Math.min(2, s + 1));
  };
  const back = () => { setError(null); setStep((s) => Math.max(0, s - 1)); };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (step < 2) { next(); return; }
    for (const s of [0, 1]) { const p = checkStep(s); if (p) { setError(p); setStep(s); return; } }
    if (password.length < PASSWORD_MIN) { setError("Digite a sua senha atual para confirmar."); passRef.current?.focus(); return; }
    const payload: WithdrawPayload = pickedKey === "copy_paste"
      ? { amount: value, withdrawal_type: "pix_copy_paste", pix_copy_paste_code: code.trim() }
      : { amount: value, withdrawal_type: "pix", pix_key_id: pickedKey };
    setBusy(true); setError(null);
    const problem = await onConfirm(payload, password);
    setBusy(false);
    if (problem) { setError(problem); setPassword(""); passRef.current?.focus(); return; }
    setAmount(""); setCode(""); setPickedKey(""); setPassword("");
  };

  const close = (next: boolean) => { if (!busy) onOpenChange(next); };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="vzf-flow" onInteractOutside={(e) => { if (busy) e.preventDefault(); }}>
        <aside className="vzf-flow-rail">
          <div>
            <DialogTitle className="vzf-flow-title">Novo saque</DialogTitle>
            <DialogDescription className="vzf-sr">Escolha o valor, o destino e confirme com a sua senha.</DialogDescription>
          </div>
          <div className="vzf-flow-bal">
            <span className="vzf-label">Disponível</span>
            <b>{balanceUnknown ? "Carregando…" : shown(Math.max(balance, 0), hidden)}</b>
          </div>
          <ol className="vzf-steps" aria-label="Etapas do saque">
            {STEPS.map((label, i) => (
              <li key={label} className="vzf-step" data-state={i === step ? "now" : i < step ? "done" : "next"} aria-current={i === step ? "step" : undefined}>
                <span className="vzf-step-n" aria-hidden>{i < step ? <Check strokeWidth={3} /> : i + 1}</span>
                {label}
              </li>
            ))}
          </ol>
          <p className="vzf-flow-safe"><ShieldCheck aria-hidden />O saque sai por Pix e só é criado depois que a sua senha é conferida.</p>
        </aside>

        <form className="vzf-flow-main" onSubmit={(e) => void submit(e)} noValidate>
          <div className="vzf-flow-body">
            {step === 0 && (
              <section aria-labelledby="vzf-s0">
                <h3 id="vzf-s0" className="vzf-flow-h">Quanto você quer sacar?</h3>
                <p className="vzf-flow-p">Sai do saldo disponível. Cada saque custa {fmtBRL(fee)}.</p>
                <div className="vzf-flow-sec">
                  <div className="vzf-amount" data-invalid={error ? "true" : undefined}>
                    <span aria-hidden>R$</span>
                    <input ref={amountRef} className="vzf-amount-input" type="text" inputMode="numeric" autoComplete="off" autoFocus placeholder="0,00"
                      aria-label="Valor do saque" aria-invalid={error ? true : undefined} aria-describedby="vzf-amount-msg"
                      value={amount} onChange={(e) => { setAmount(maskBRL(e.target.value)); setError(null); }} />
                  </div>
                  <div className="vzf-quick">
                    {QUICK_FILLS.map((q) => (
                      <button key={q.label} type="button" className="vzf-btn" data-size="sm" disabled={balanceUnknown || balance <= fee}
                        onClick={() => { setAmount(maskBRL(String(Math.floor(balance * q.pct * 100)))); setError(null); }}>
                        {q.label}
                      </button>
                    ))}
                  </div>
                  <dl className="vzf-calc" id="vzf-amount-msg">
                    <div><dt>Valor do saque</dt><dd>{fmtBRL(value)}</dd></div>
                    <div><dt>Taxa de saque</dt><dd className="vzf-minus">− {fmtBRL(fee)}</dd></div>
                    <div className="vzf-calc-total"><dt>Você recebe</dt><dd>{fmtBRL(net)}</dd></div>
                  </dl>
                </div>
              </section>
            )}

            {step === 1 && (
              <section aria-labelledby="vzf-s1">
                <h3 id="vzf-s1" className="vzf-flow-h">Para onde enviar?</h3>
                <p className="vzf-flow-p">O dinheiro vai por Pix para a chave escolhida.</p>
                <div className="vzf-flow-sec">
                  <WithdrawDestinationPicker pixKeys={pixKeys} pickedKey={pickedKey} onPickKey={(v) => { setPickedKey(v); setError(null); }} copyPasteCode={code} onCopyPasteChange={(v) => { setCode(v); setError(null); }} />
                </div>
              </section>
            )}

            {step === 2 && (
              <section aria-labelledby="vzf-s2">
                <h3 id="vzf-s2" className="vzf-flow-h">Confira e confirme</h3>
                <p className="vzf-flow-p">Depois de confirmado, o pedido entra na fila e aparece no histórico.</p>
                <div className="vzf-flow-sec">
                  <dl className="vzf-calc">
                    <div><dt>Destino</dt><dd>{destination ? <>{destination.kind}<br /><span className="vzf-mono" style={{ fontSize: 12.5, fontWeight: 450 }}>{destination.value}</span></> : "—"}</dd></div>
                    <div><dt>Valor do saque</dt><dd>{fmtBRL(value)}</dd></div>
                    <div><dt>Taxa de saque</dt><dd className="vzf-minus">− {fmtBRL(fee)}</dd></div>
                    <div className="vzf-calc-total"><dt>Você recebe</dt><dd>{fmtBRL(net)}</dd></div>
                  </dl>
                  <div className="vzf-field">
                    <label className="vzf-field-label" htmlFor="vzf-pass">Senha atual <em>a mesma que você usa para entrar</em></label>
                    <div className="vzf-pass">
                      <input id="vzf-pass" ref={passRef} className="vzf-input" type={showPass ? "text" : "password"} autoComplete="current-password" maxLength={128}
                        value={password} onChange={(e) => { setPassword(e.target.value); setError(null); }} />
                      <button type="button" className="vzf-btn" data-tone="quiet" data-icon="" onClick={() => setShowPass((v) => !v)} aria-label={showPass ? "Ocultar senha" : "Mostrar senha"} aria-pressed={showPass}>
                        {showPass ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </div>

          {error && <div className="vzf-flow-err"><p className="vzf-hint" data-tone="error" role="alert" style={{ paddingBottom: 12 }}>{error}</p></div>}

          <div className="vzf-flow-foot">
            {step > 0
              ? <button type="button" className="vzf-btn" data-tone="quiet" onClick={back} disabled={busy}><ArrowLeft aria-hidden />Voltar</button>
              : <button type="button" className="vzf-btn" data-tone="quiet" onClick={() => close(false)}>Cancelar</button>}
            <div>
              {step < 2 ? (
                <button type="submit" className="vzf-btn" data-tone="primary" data-size="lg" disabled={balanceUnknown}>
                  {balanceUnknown ? "Carregando saldo…" : "Continuar"}
                </button>
              ) : (
                <button type="submit" className="vzf-btn" data-tone="primary" data-size="lg" disabled={busy || password.length < PASSWORD_MIN}>
                  {busy ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <LockKeyhole aria-hidden />}
                  {busy ? "Confirmando…" : `Confirmar saque de ${fmtBRL(value)}`}
                </button>
              )}
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
