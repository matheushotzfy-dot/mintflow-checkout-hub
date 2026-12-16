import { safeNavigationUrl } from "@/lib/safeUrl";
import { useMemo, useRef } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Copy, ExternalLink, MessageCircle, Undo2, X } from "lucide-react";
import { txStatusMeta } from "@/components/seller-ui/txMeta";
import { copyText } from "@/components/seller-ui/copy";
import { TransactionTimeline } from "@/components/transactions/TransactionTimeline";
import { VzvMethod, VzvStatus } from "@/components/vendas-ui";
import type { Tables } from "@/integrations/supabase/types";
import { deriveTransactionStatus, formatCurrency, isApprovedTransaction } from "@/lib/utils";
import { trackingParams } from "./detailMeta";

type Transaction = Tables<"transactions">;

interface TransactionDetailPanelProps {
  /** `null` fecha o painel (a última venda fica na tela só durante a animação de saída). */
  tx: (Transaction & { buyer_ip?: string | null }) | null;
  products: Record<string, string>;
  onClose: () => void;
  onRefund?: (tx: Transaction) => void;
  variant?: "seller" | "admin";
  seller?: { full_name?: string | null; email?: string | null; nickname?: string | null } | null;
}

const SP = "America/Sao_Paulo";
const dateTime = (iso: string) => new Intl.DateTimeFormat("pt-BR", { timeZone: SP, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const dayOnly = (iso: string) => new Intl.DateTimeFormat("pt-BR", { timeZone: SP, day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso));
const money = (n: number | null | undefined) => formatCurrency(Number(n ?? 0));

/** Linha do recibo: rótulo, pontilhado e valor. */
function Line({ label, value, tone, total }: { label: string; value: string; tone?: "minus" | "warn"; total?: boolean }) {
  return (
    <li data-tone={tone} className={total ? "is-total" : undefined}>
      <span>{label}</span><span aria-hidden className="vzv-leader" /><b>{value}</b>
    </li>
  );
}

/**
 * Detalhe de uma venda numa ficha lateral (tela cheia no celular): valor, situação, recibo das taxas, cliente,
 * origem e linha do tempo. É um diálogo Radix de verdade, então o reembolso abre por cima e o foco fica preso.
 * Serve o painel do seller e o do admin (`variant`).
 */
export function TransactionDetailPanel({ tx, products, onClose, onRefund, variant = "seller", seller }: TransactionDetailPanelProps) {
  // guarda a última venda para o conteúdo não sumir enquanto o painel fecha
  const last = useRef(tx);
  if (tx) last.current = tx;
  const t = tx ?? last.current;
  const tracking = useMemo(() => trackingParams(t?.checkout_session_id), [t?.checkout_session_id]);
  if (!t) return null;

  const admin = variant === "admin";
  const name = t.customer_name || "Cliente";
  const product = t.product_id ? products[t.product_id] || "Produto removido" : "Venda avulsa";
  const status = deriveTransactionStatus(t);
  const meta = txStatusMeta(status);
  const phoneDigits = (t.customer_phone ?? "").replace(/\D/g, "");
  const whatsapp = phoneDigits.length >= 10 ? `https://wa.me/${phoneDigits.startsWith("55") ? phoneDigits : `55${phoneDigits}`}` : null;
  const origin = /^https?:\/\//i.test(t.checkout_session_id ?? "") ? safeNavigationUrl(t.checkout_session_id) : null;
  const canRefund = !!onRefund && !admin && isApprovedTransaction(status);
  const refunded = Number(t.refunded_amount ?? 0);
  const retained = Number(t.retained_amount ?? 0);
  const feePercent = Number(t.fee_percent_amount ?? 0);
  const feeFixed = Number(t.fee_fixed_amount ?? 0);
  const discount = Number(t.discount_amount ?? 0);
  const acquirerCost = Number(t.acquirer_fee_amount ?? 0);
  const hasFooter = canRefund || !!whatsapp || !!origin;
  const [intPart, cents] = Number(t.amount ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).split(",");

  return (
    <DialogPrimitive.Root open={!!tx} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="vzv-scrim" />
        <DialogPrimitive.Content className="vzv-drawer" aria-describedby={undefined}>
          <div className="vzv-dr-top">
            <span className="vzv-dr-kind">{admin ? "Transação" : "Venda"}</span>
            <VzvStatus label={meta.label} tone={meta.tone} />
            <div className="vzv-dr-top-end">
              <DialogPrimitive.Close className="vzv-icon-btn" aria-label="Fechar"><X /></DialogPrimitive.Close>
            </div>
          </div>

          <div className="vzv-dr-body">
            <section className="vzv-dr-hero" aria-label="Valor da venda">
              <p className="vzv-dr-amount"><small>R$</small>{intPart}<span className="text-muted-foreground">,{cents}</span></p>
              <div className="vzv-dr-meta">
                <VzvMethod method={t.payment_method} />
                <span className="text-[13px] text-muted-foreground">{dateTime(t.created_at)}</span>
                {t.is_simulated && <span className="vzv-tag" title="Venda de teste: não entra no saldo nem nos totais">Simulação</span>}
              </div>
              <DialogPrimitive.Title className="vzv-dr-name">{name}</DialogPrimitive.Title>
              <p className="vzv-dr-desc">{product}</p>
              <div className="vzv-idline">
                <code className="vzv-mono" title={t.id}>{t.id}</code>
                <button type="button" onClick={() => { void copyText(t.id, "Código copiado"); }} aria-label="Copiar código da venda" className="vzv-icon-btn"><Copy /></button>
              </div>
            </section>

            <section className="vzv-dr-sec" aria-label="Valores">
              <h3 className="vzv-dr-h">Valores</h3>
              <ul className="vzv-receipt">
                <Line label="Valor da venda" value={money(t.amount)} />
                <Line label="Taxa" value={`− ${money(t.fee_amount)}`} tone="minus" />
                <Line label="Você recebe" value={money(t.net_amount)} total />
              </ul>
              {(feePercent > 0 || feeFixed > 0 || discount > 0 || refunded > 0 || (retained > 0 && !t.retention_released) || admin) && (
                <dl className="vzv-kv vzv-kv--sub">
                  {feePercent > 0 && <><dt>Taxa percentual</dt><dd>{money(feePercent)}</dd></>}
                  {feeFixed > 0 && <><dt>Taxa fixa</dt><dd>{money(feeFixed)}</dd></>}
                  {discount > 0 && <><dt>Desconto do cupom</dt><dd>{`− ${money(discount)}`}</dd></>}
                  {refunded > 0 && <><dt>Já reembolsado</dt><dd data-tone="warn">{`− ${money(refunded)}`}</dd></>}
                  {retained > 0 && !t.retention_released && (
                    <><dt>Retido</dt><dd data-tone="warn">{money(retained)}{t.retained_until ? `, libera em ${dayOnly(t.retained_until)}` : ""}</dd></>
                  )}
                  {admin && <><dt>Custo da adquirente</dt><dd>{money(acquirerCost)}</dd></>}
                  {admin && <><dt>Margem da taxa</dt><dd data-tone="ok">{money(Number(t.fee_amount ?? 0) - acquirerCost)}</dd></>}
                </dl>
              )}
            </section>

            <section className="vzv-dr-sec" aria-label="Cliente">
              <h3 className="vzv-dr-h">Cliente</h3>
              <dl className="vzv-kv">
                <dt>Nome</dt><dd>{t.customer_name || "—"}</dd>
                <dt>E-mail</dt><dd>{t.customer_email || "—"}</dd>
                <dt>Telefone</dt><dd>{t.customer_phone || "—"}</dd>
                {t.customer_document && <><dt>CPF/CNPJ</dt><dd className="vzv-mono">{t.customer_document}</dd></>}
                {admin && t.buyer_ip && <><dt>IP</dt><dd className="vzv-mono">{t.buyer_ip}</dd></>}
              </dl>
            </section>

            {admin && seller && (
              <section className="vzv-dr-sec" aria-label="Seller">
                <h3 className="vzv-dr-h">Seller</h3>
                <dl className="vzv-kv">
                  <dt>Nome</dt><dd>{seller.full_name || seller.nickname || "—"}</dd>
                  <dt>E-mail</dt><dd>{seller.email || "—"}</dd>
                  <dt>ID</dt><dd className="vzv-mono">{t.user_id}</dd>
                </dl>
              </section>
            )}

            {tracking.length > 0 && (
              <section className="vzv-dr-sec" aria-label="Origem da venda">
                <h3 className="vzv-dr-h">Origem da venda</h3>
                <dl className="vzv-utm">
                  {tracking.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}
                </dl>
              </section>
            )}

            <section className="vzv-dr-sec" aria-label={admin ? "Auditoria" : "Histórico da venda"}>
              <h3 className="vzv-dr-h">{admin ? "Auditoria" : "Histórico"}</h3>
              <TransactionTimeline transactionId={t.id} variant={variant} />
            </section>
          </div>

          {hasFooter && (
            <div className="vzv-dr-foot">
              {origin && <a href={origin} target="_blank" rel="noopener noreferrer" className="vzv-btn"><ExternalLink />Ver origem</a>}
              {whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="vzv-btn"><MessageCircle />WhatsApp</a>}
              {canRefund && <button type="button" onClick={() => onRefund?.(t)} className="vzv-btn vzv-btn--danger"><Undo2 />Reembolsar</button>}
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
