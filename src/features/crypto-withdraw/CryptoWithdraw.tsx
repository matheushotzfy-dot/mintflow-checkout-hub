import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Bitcoin, Check, Copy, ExternalLink, Loader2, PauseCircle, RefreshCw, Timer } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { usePlatformPauses } from "@/hooks/usePlatformPauses";
import { usePrivacyMode } from "@/hooks/usePrivacyMode";
import { ReauthenticationDialog } from "@/components/security/ReauthenticationDialog";
import { SectionTabs } from "@/components/seller-ui/SectionTabs";
import { EyeToggle, FinEmpty, FinHead, FinNote, FinPage, FinStatus, Skel, shown } from "@/components/financeiro/vz";
import { maskBRL, parseBRL, toMaskedBRL } from "@/components/seller-ui/money";
import { functionErrorMessage } from "@/lib/functionError";
import { openExternal } from "@/lib/safeUrl";
import { formatCurrency } from "@/lib/utils";
import { CRYPTO_KEY, requestQuote, useAvailableBalance, useCryptoWithdrawals, type CryptoWithdrawalRow } from "./cryptoApi";
import {
  CRYPTO_STATUS, addressProblem, amountProblem, clock, fmtPct, fmtRate, fmtUsdt, maxAmount, quotePreview, secondsLeft, shortAddress, tronChecksumOk, txUrl,
  type CryptoQuote, type CryptoTerms,
} from "./cryptoModel";

const fmt = formatCurrency;
const day = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

const copy = (value: string, what: string) => {
  navigator.clipboard.writeText(value).then(
    () => toast.success(`${what} copiado`),
    () => toast.error("Não foi possível copiar. Selecione o texto e copie manualmente."),
  );
};

/**
 * Saque em USDT pela rede TRON. Só aparece para conta liberada pelo dono (`SaquesHub` decide).
 *
 * O caminho tem três passos na mesma tela: valor e endereço, cotação (que vale por pouco tempo e mostra exatamente
 * quanto USDT chega) e a confirmação com a senha. O valor sai do saldo quando o pedido é aceito; o envio é feito
 * pela equipe e o hash aparece aqui embaixo.
 */
export default function CryptoWithdraw({ terms, tabs }: { terms: CryptoTerms; tabs: ReactNode }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const pauses = usePlatformPauses();
  const { hidden, toggle } = usePrivacyMode();
  const balanceQ = useAvailableBalance(user?.id);
  const historyQ = useCryptoWithdrawals(user?.id);
  const balance = balanceQ.data ?? null;

  const [amount, setAmount] = useState("");
  const [address, setAddress] = useState("");
  const [touched, setTouched] = useState(false);
  const [checksumBad, setChecksumBad] = useState(false);
  const [quote, setQuote] = useState<CryptoQuote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [reauthOpen, setReauthOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // O relógio só anda enquanto existe uma cotação aberta.
  useEffect(() => {
    if (!quote) return undefined;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [quote]);

  const value = parseBRL(amount);
  const left = quote ? secondsLeft(quote.expiresAt, now) : 0;
  const expired = !!quote && left <= 0;
  const preview = useMemo(() => quotePreview(value, quote?.feePct ?? terms.feePct, quote?.rate ?? 0), [value, quote, terms.feePct]);
  const max = balance === null ? 0 : maxAmount(balance, terms);

  const amountError = amountProblem(value, balance, terms);
  const addressError = addressProblem(address) ?? (checksumBad ? "Esse endereço não confere: alguma letra está trocada. Copie e cole de novo." : null);
  const tooSmall = !!quote && !expired && !amountError && preview.usdt < terms.minUsdt ? `Com esse valor chegam menos de ${fmtUsdt(terms.minUsdt)} USDT, que é o mínimo.` : null;
  const paused = pauses.withdrawals;

  /** Confere os dois campos (o dígito verificador do endereço é assíncrono). */
  const validate = async (): Promise<boolean> => {
    setTouched(true); setFormError(null);
    if (amountError || addressProblem(address)) return false;
    const ok = await tronChecksumOk(address).catch(() => true); // sem a conta no navegador, quem decide é o servidor
    setChecksumBad(!ok);
    return ok;
  };

  const getQuote = async () => {
    if (quoting || paused) return;
    if (!(await validate())) return;
    setQuoting(true);
    try { setQuote(await requestQuote()); }
    catch (err) { setQuote(null); setFormError(err instanceof Error ? err.message : "Não foi possível obter a cotação agora."); }
    finally { setQuoting(false); }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!quote || expired) { await getQuote(); return; }
    if (!(await validate()) || tooSmall) return;
    setReauthOpen(true);
  };

  const confirm = async (password: string) => {
    if (!quote) return;
    setSubmitting(true);
    const { data, error } = await supabase.functions.invoke("sensitive-financial-action", {
      body: {
        action: "request_withdrawal", password,
        payload: { amount: value, withdrawal_type: "crypto", crypto_currency: "USDT", crypto_network: "TRC20", crypto_address: address.trim(), crypto_quote_id: quote.id },
      },
    });
    setSubmitting(false);
    if (error || !(data as { success?: boolean } | null)?.success) {
      const message = await functionErrorMessage(error, data, "Não foi possível enviar o pedido. Nada saiu do seu saldo.");
      // Senha errada: a pessoa tenta de novo no mesmo diálogo. Qualquer outro motivo volta para o formulário.
      if (/senha/i.test(message)) { toast.error(message); return; }
      setReauthOpen(false);
      setFormError(message);
      if (/cota[cç][aã]o|condi[cç][oõ]es/i.test(message)) setQuote(null);
      return;
    }
    toast.success(`Pedido enviado: ${fmtUsdt(preview.usdt)} USDT`);
    setReauthOpen(false); setQuote(null); setAmount(""); setAddress(""); setTouched(false); setFormError(null);
    void qc.invalidateQueries({ queryKey: CRYPTO_KEY });
    void qc.invalidateQueries({ queryKey: ["withdrawals"] });
  };

  const live = !!quote && !expired;
  const rows = historyQ.data ?? [];

  return (
    <FinPage>
      <ReauthenticationDialog
        open={reauthOpen} busy={submitting}
        title="Confirme o saque em USDT"
        description={quote ? `${fmt(value)} saem do seu saldo e ${fmtUsdt(preview.usdt)} USDT vão para ${shortAddress(address.trim())}. Envio em cripto não tem como desfazer.` : undefined}
        onOpenChange={setReauthOpen} onConfirm={confirm}
      />
      <SectionTabs section="money" />
      <FinHead
        crumb="Financeiro / Saques / USDT"
        title="Saque em USDT"
        sub="Receba o seu saldo em USDT, na rede TRON (TRC20)."
        actions={<EyeToggle hidden={hidden} onToggle={toggle} />}
      />
      {tabs}
      {paused && (
        <FinNote tone="warn" icon={<PauseCircle aria-hidden />} title="Os saques estão pausados no momento">
          Não dá para pedir novos saques agora. Seu saldo continua seguro e os pedidos que já estão na fila seguem o fluxo normal.
        </FinNote>
      )}

      <div className="vzf-crypto">
        <form onSubmit={onSubmit} noValidate className="vzf-panel" aria-label="Pedir saque em USDT">
          <div className="vzf-panel-head">
            <div className="vzf-method">
              <span className="vzf-glyph" data-tone="brand" aria-hidden><Bitcoin /></span>
              <span><b>USDT na rede TRON</b><small>Taxa de saque de {fmtPct(terms.feePct)}, já mostrada na cotação.</small></span>
            </div>
            <div style={{ textAlign: "right" }}>
              <span className="vzf-label">Disponível</span>
              <div style={{ marginTop: 4, fontSize: 17, fontWeight: 600 }} className="vzf-num">
                {balance === null ? <span aria-label="Carregando saldo"><Skel w={96} h={22} /></span> : shown(Math.max(balance, 0), hidden)}
              </div>
            </div>
          </div>
          <div className="vzf-rule" />

          <div style={{ display: "grid", gap: 20, padding: 20 }}>
            <div className="vzf-field">
              <div className="vzf-field-label">
                <label htmlFor="cw-amount">Quanto sacar</label>
                {max >= 10 && (
                  <button type="button" onClick={() => setAmount(toMaskedBRL(max))} className="vzf-link">Usar {fmt(max)}</button>
                )}
              </div>
              <div className="vzf-amount" data-invalid={touched && amountError ? "true" : undefined}>
                <span aria-hidden>R$</span>
                <input id="cw-amount" type="text" className="vzf-amount-input" inputMode="numeric" autoComplete="off" placeholder="0,00"
                  value={amount} onChange={(e) => setAmount(maskBRL(e.target.value))}
                  aria-invalid={touched && !!amountError} aria-describedby="cw-amount-hint" />
              </div>
              <p id="cw-amount-hint" role={touched && amountError ? "alert" : undefined} className="vzf-hint" data-tone={touched && amountError ? "error" : undefined}>
                {touched && amountError ? amountError : terms.first ? `No primeiro saque em cripto o limite é ${fmt(terms.firstLimit)}. Depois, ${fmt(terms.dailyLimit)} por dia.` : `Limite de ${fmt(terms.dailyLimit)} por dia em cripto. Hoje você já pediu ${fmt(terms.usedToday)}.`}
              </p>
            </div>

            <div className="vzf-field">
              <label htmlFor="cw-address" className="vzf-field-label">Endereço da carteira (TRC20)</label>
              <input id="cw-address" className="vzf-input vzf-mono" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="T…" maxLength={40}
                value={address} onChange={(e) => { setAddress(e.target.value.replace(/\s/g, "")); setChecksumBad(false); }}
                aria-invalid={touched && !!addressError} aria-describedby="cw-address-hint" />
              <p id="cw-address-hint" role={touched && addressError ? "alert" : undefined} className="vzf-hint" data-tone={touched && addressError ? "error" : undefined}>
                {touched && addressError ? addressError : "Use o endereço de depósito de USDT na rede TRON da sua carteira ou corretora. Começa com T e tem 34 caracteres."}
              </p>
            </div>

            {formError && <p role="alert" className="vzf-note" data-tone="error" style={{ fontWeight: 500, color: "hsl(var(--destructive))" }}>{formError}</p>}
          </div>

          <div className="vzf-flow-foot" style={{ borderRadius: "0 0 14px 14px" }}>
            <span className="vzf-hint">{live ? "Confirmando dentro do prazo, vale a cotação ao lado." : "A cotação vale por pouco tempo depois de pedida."}</span>
            <div>
              {live && (
                <button type="button" onClick={() => void getQuote()} disabled={quoting} className="vzf-btn">
                  <RefreshCw aria-hidden />Atualizar cotação
                </button>
              )}
              <button type="submit" disabled={quoting || paused || balance === null} className="vzf-btn" data-tone="primary">
                {quoting ? <><Loader2 className="animate-spin" aria-hidden />Buscando a cotação</>
                  : live ? <><Check aria-hidden />Confirmar saque</>
                  : quote ? <><RefreshCw aria-hidden />Atualizar cotação</>
                  : "Ver cotação"}
              </button>
            </div>
          </div>
        </form>

        <div className="vzf-stack">
          {quote ? (
            <section aria-label="Cotação" aria-live="polite" className="vzf-panel vzf-ticket" data-dim={expired ? "true" : undefined}>
              <span className="vzf-label">Você recebe</span>
              <p className="vzf-ticket-big">{fmtUsdt(preview.usdt)} <em>USDT</em></p>
              <dl className="vzf-calc" style={{ marginTop: 14 }}>
                <div><dt>Valor do saque</dt><dd>{fmt(value)}</dd></div>
                <div><dt>Taxa de saque ({fmtPct(quote.feePct)})</dt><dd>{fmt(-preview.fee)}</dd></div>
                <div><dt>Cotação</dt><dd>{fmtRate(quote.rate)} por USDT</dd></div>
              </dl>
              <p className="vzf-clock" data-tone={expired ? "done" : left <= 15 ? "warn" : undefined}>
                <Timer aria-hidden />
                {expired ? "A cotação venceu. Atualize para ver o valor de agora." : `Cotação válida por ${clock(left)}. Confirmando dentro desse tempo, é esse o valor que você recebe.`}
              </p>
              {tooSmall && <p role="alert" className="vzf-hint" data-tone="error" style={{ marginTop: 8 }}>{tooSmall}</p>}
            </section>
          ) : (
            <section className="vzf-panel vzf-ticket" aria-label="Como funciona o saque em USDT">
              <span className="vzf-label">Como funciona</span>
              <ol className="vzf-howto">
                <li><b>Cotação travada.</b> A quantidade de USDT é a da cotação que você confirmar, mesmo que o preço mude depois.</li>
                <li><b>Saldo reservado.</b> O valor sai do seu saldo quando o pedido é aceito. Se a equipe recusar, ele volta inteiro.</li>
                <li><b>Envio pela equipe.</b> A equipe confere o pedido e envia. Você recebe um aviso e o hash da transação fica aqui.</li>
                <li><b>Sem volta.</b> Envio em cripto não tem como desfazer. Confira o endereço e a rede antes de confirmar.</li>
              </ol>
            </section>
          )}
        </div>
      </div>

      <section className="vzf-panel" aria-label="Saques em USDT">
        <div className="vzf-panel-head"><h2 className="vzf-panel-title">Seus saques em USDT</h2></div>
        <div className="vzf-rule" />
        {historyQ.isError ? (
          <FinEmpty title="Não foi possível carregar os pedidos." action={<button type="button" onClick={() => void historyQ.refetch()} className="vzf-btn">Tentar de novo</button>} />
        ) : historyQ.isPending ? (
          <div style={{ display: "grid", gap: 10, padding: 20 }}><Skel w="100%" h={44} /><Skel w="100%" h={44} /></div>
        ) : rows.length === 0 ? (
          <FinEmpty icon={<Bitcoin />} title="Nenhum saque em USDT ainda" text="Os pedidos aparecem aqui, com a situação e o hash da transação quando forem enviados." />
        ) : (
          <ul className="vzf-rows">{rows.map((w) => <HistoryRow key={w.id} w={w} hidden={hidden} />)}</ul>
        )}
      </section>
    </FinPage>
  );
}

function HistoryRow({ w, hidden }: { w: CryptoWithdrawalRow; hidden: boolean }) {
  const st = CRYPTO_STATUS[w.status] ?? CRYPTO_STATUS.pending;
  const url = txUrl(w.crypto_tx_hash);
  return (
    <li className="vzf-row" style={{ flexWrap: "wrap", padding: "14px 20px" }}>
      <span className="vzf-glyph" data-tone="brand" aria-hidden><Bitcoin /></span>
      <div className="vzf-row-main" style={{ minWidth: 200 }}>
        <b className="vzf-num" style={{ fontSize: 14.5 }}>
          {w.crypto_amount != null ? `${fmtUsdt(Number(w.crypto_amount))} USDT` : "USDT"}
          <span style={{ marginLeft: 8, fontWeight: 400, fontSize: 13, color: "hsl(var(--muted-foreground))" }}>{hidden ? "R$ ••••" : fmt(Number(w.amount))}{w.crypto_rate != null ? `, cotação ${fmtRate(Number(w.crypto_rate))}` : ""}</span>
        </b>
        <small>
          {day(w.created_at)}{w.crypto_address ? <>, para <span className="vzf-mono" style={{ color: "hsl(var(--foreground))" }}>{shortAddress(w.crypto_address)}</span></> : null}
        </small>
        {w.status === "rejected" && w.rejection_reason && <p className="vzf-why">Motivo: {w.rejection_reason}</p>}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        {w.crypto_tx_hash && (
          <>
            <button type="button" onClick={() => copy(w.crypto_tx_hash as string, "Hash")} className="vzf-btn" data-size="sm" aria-label="Copiar o hash da transação">
              <Copy aria-hidden /><span className="vzf-mono">{shortAddress(w.crypto_tx_hash)}</span>
            </button>
            {url && (
              <button type="button" onClick={() => openExternal(url)} className="vzf-btn" data-size="sm">
                <ExternalLink aria-hidden />Ver na rede
              </button>
            )}
          </>
        )}
        <FinStatus tone={st.tone}>{st.label}</FinStatus>
      </div>
    </li>
  );
}
