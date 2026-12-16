import { ChevronDown, Loader2, Lock, ShieldCheck, Tag } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { cleanCouponCode } from "../coupon";
import { formatBRL, type InstallmentOption, type OrderTotals } from "../pricing";
import type { AppliedCoupon, CheckoutBump, CheckoutMethod, CheckoutProduct } from "../types";

export interface CouponApi {
  applied: AppliedCoupon | null;
  busy: boolean;
  error: string | null;
  apply: (code: string) => Promise<boolean>;
  remove: () => void;
}

interface ReceiptProps {
  product: CheckoutProduct;
  bumps: CheckoutBump[];
  totals: OrderTotals;
  coupon: CouponApi;
  method: CheckoutMethod;
  installment: InstallmentOption;
}

const CTA_LABEL: Record<CheckoutMethod, string> = { pix: "Pagar com Pix", credit_card: "Pagar com cartão", boleto: "Gerar boleto" };

function Line({ name, price, kind, note }: { name: string; price: string; kind?: "discount"; note?: string }) {
  return (
    <li className="ck-line" data-kind={kind}>
      <span className="ck-line-name">{name}{note && <small>{note}</small>}</span>
      <span className="ck-line-price ck-num">{price}</span>
    </li>
  );
}

function CouponBox({ coupon, discount }: { coupon: CouponApi; discount: number }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);

  if (coupon.applied) {
    return (
      <div className="ck-coupon">
        <div className="ck-applied">
          <Tag size={14} aria-hidden="true" />
          <span>Cupom <strong className="ck-mono">{coupon.applied.code}</strong>{discount > 0 ? ` (− ${formatBRL(discount)})` : ""}</span>
          <button type="button" className="ck-link-btn" onClick={coupon.remove}>Remover</button>
        </div>
      </div>
    );
  }
  if (!open) {
    return (
      <div className="ck-coupon">
        <button type="button" className="ck-link-btn ck-coupon-open" onClick={() => setOpen(true)}><Tag size={14} aria-hidden="true" />Tenho um cupom</button>
      </div>
    );
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (await coupon.apply(code)) { setCode(""); setOpen(false); }
  };
  return (
    <div className="ck-coupon">
      <label className="ck-label" htmlFor="ck-coupon">Cupom de desconto</label>
      <div className="ck-coupon-row" role="group" aria-label="Aplicar cupom">
        <input
          ref={input} id="ck-coupon" className="ck-input ck-input-mono" value={code} autoComplete="off" autoCapitalize="characters" spellCheck={false}
          aria-invalid={coupon.error ? true : undefined} aria-describedby={coupon.error ? "ck-coupon-msg" : undefined}
          onChange={(event) => setCode(cleanCouponCode(event.target.value))}
          onKeyDown={(event) => { if (event.key === "Enter") void submit(event); }}
          placeholder="CODIGO"
        />
        <button type="button" className="ck-btn" disabled={coupon.busy || code.length < 3} onClick={(event) => void submit(event)}>
          {coupon.busy ? <Loader2 size={16} className="ck-spin-inline" aria-hidden="true" /> : null}Aplicar
        </button>
      </div>
      {coupon.error && <p id="ck-coupon-msg" className="ck-msg" data-tone="error" role="alert">{coupon.error}</p>}
    </div>
  );
}

/**
 * Resumo do pedido (coluna da esquerda no computador; no celular abre e fecha no topo).
 * Mostra só o que vai ser cobrado: produto, ofertas escolhidas, cupom e o total. Quem paga é o botão do formulário.
 */
export function Receipt({ product, bumps, totals, coupon, method, installment }: ReceiptProps) {
  const [open, setOpen] = useState(false);
  const showInstallments = method === "credit_card" && installment.count > 1;
  const payNow = showInstallments ? installment.total : totals.total;
  const count = 1 + bumps.length;
  return (
    <div className="ck-receipt" id="ck-summary" data-open={open}>
      <button type="button" className="ck-receipt-toggle" aria-expanded={open} aria-controls="ck-receipt-body" onClick={() => setOpen((value) => !value)}>
        <span>{open ? "Esconder o resumo" : "Ver o resumo"} <span className="ck-sr">do pedido</span><small>{count} {count === 1 ? "item" : "itens"}</small></span>
        <strong className="ck-num">{formatBRL(payNow)}</strong>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <div className="ck-receipt-body" id="ck-receipt-body">
        <h2>Resumo do pedido</h2>
        <ul className="ck-lines">
          <Line name={product.name} price={formatBRL(totals.price)} />
          {bumps.map((bump) => <Line key={bump.id} name={bump.name} price={formatBRL(bump.price)} />)}
          {totals.discount > 0 && <Line name={`Cupom ${coupon.applied?.code ?? ""}`.trim()} price={`− ${formatBRL(totals.discount)}`} kind="discount" />}
        </ul>
        <CouponBox coupon={coupon} discount={totals.discount} />
        <div className="ck-total" aria-live="polite">
          <span className="ck-total-label">Total</span>
          <span className="ck-total-value ck-num">{formatBRL(payNow)}</span>
        </div>
        {showInstallments && <p className="ck-total-sub ck-num">{installment.count}x de {formatBRL(installment.perInstallment)}</p>}

        {product.guaranteeEnabled && (
          <div className="ck-guarantee">
            <ShieldCheck size={18} aria-hidden="true" />
            <div><strong>Garantia de 7 dias</strong><span>Se não for o que você esperava, peça o reembolso em até 7 dias depois da compra.</span></div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * O botão que paga. No computador fica no fim do formulário; abaixo de 960px a mesma faixa vira um rodapé preso na
 * tela (valor + botão sempre à mão). É um botão só: nunca crie um segundo botão de enviar.
 */
export function PayBar({ totals, method, installment, submitting, blockedReason }: { totals: OrderTotals; method: CheckoutMethod; installment: InstallmentOption; submitting: boolean; blockedReason: string | null }) {
  const showInstallments = method === "credit_card" && installment.count > 1;
  const label = submitting ? "Processando…" : blockedReason ? "Pagamento indisponível" : CTA_LABEL[method];
  const payNow = showInstallments ? installment.total : totals.total;
  return (
    <div className="ck-pay">
      <div className="ck-paybar">
        <button type="button" className="ck-paybar-total" aria-label="Ver resumo do pedido" onClick={() => document.getElementById("ck-summary")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
          <span>Você paga</span>
          <strong className="ck-num" key={payNow}>{formatBRL(payNow)}</strong>
          {showInstallments && <em className="ck-num">{installment.count}x de {formatBRL(installment.perInstallment)}</em>}
        </button>
        <button type="submit" className="ck-cta" disabled={submitting || blockedReason !== null} data-busy={submitting} aria-describedby={blockedReason ? "ck-cta-help" : undefined}>
          {submitting ? <Loader2 size={18} className="ck-spin-inline" aria-hidden="true" /> : <Lock size={16} aria-hidden="true" />}
          {label}
        </button>
      </div>
      {blockedReason && <p id="ck-cta-help" className="ck-cta-help">{blockedReason}</p>}
      <p className="ck-legal">
        Ao continuar, você concorda com os <a href="/termos-de-uso" target="_blank" rel="noopener noreferrer">Termos de Uso</a> e a{" "}
        <a href="/politica-de-privacidade" target="_blank" rel="noopener noreferrer">Política de Privacidade</a>.
      </p>
    </div>
  );
}
