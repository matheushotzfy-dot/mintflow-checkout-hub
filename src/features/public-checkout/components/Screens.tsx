import { AlertCircle, Check, Copy, ExternalLink, FileText, PackageX, QrCode, RefreshCw, WifiOff } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { copyText } from "../copyText";
import type { PaymentRecord } from "../useCheckoutFlow";
import { formatBRL } from "../pricing";
import { parsePaymentPayload } from "../status";
import type { CheckoutProduct } from "../types";
import { CheckoutFoot, CheckoutShell } from "./CheckoutShell";
import { PostPurchaseOffer } from "./PostPurchaseOffer";

/* ── Carregando: o mesmo desenho do checkout, em cinza ── */
export function CheckoutSkeleton() {
  const bar = (width: string | number, height: number, extra?: React.CSSProperties) => <div className="ck-skel" style={{ width, height, ...extra }} />;
  return (
    <CheckoutShell mode="gray">
      <div className="ck-split" role="status" aria-label="Carregando o checkout">
        <div className="ck-order"><div className="ck-order-in">
          {bar("40%", 14, { marginBottom: 28 })}
          <div style={{ display: "flex", gap: 14, alignItems: "center", marginBottom: 28 }}>{bar(56, 56)}<div style={{ flex: 1 }}>{bar("70%", 20, { marginBottom: 10 })}{bar("35%", 26)}</div></div>
          {bar("100%", 14, { marginBottom: 12 })}{bar("100%", 14, { marginBottom: 24 })}{bar("50%", 28, { marginLeft: "auto" })}
        </div></div>
        <div className="ck-formcol"><div className="ck-form">
          {bar("30%", 18)}{bar("100%", 48)}{bar("100%", 48)}{bar("100%", 48)}{bar("25%", 18, { marginTop: 12 })}{bar("100%", 56)}{bar("100%", 52, { marginTop: 8 })}
        </div></div>
      </div>
    </CheckoutShell>
  );
}

/* ── Tela de estado (fechado, erro, resultado) ── */
export function StatePanel({ icon, tone, title, text, children }: { icon: ReactNode; tone?: "ok" | "error"; title: string; text: string; children?: ReactNode }) {
  return (
    <main className="ck-stage">
      <div className="ck-state">
        <span className="ck-badge-icon" data-tone={tone}>{icon}</span>
        <h1>{title}</h1>
        <p className="ck-state-text">{text}</p>
        {children}
      </div>
    </main>
  );
}

const CLOSED_COPY: Record<string, [string, string]> = {
  pending_review: ["Produto em análise", "Este produto está aguardando aprovação e ainda não recebe pagamentos."],
  draft: ["Produto em rascunho", "O produtor ainda não publicou este produto."],
  inactive: ["Produto indisponível", "Este produto não está aceitando pagamentos no momento."],
  rejected: ["Produto indisponível", "Este produto não está aceitando pagamentos no momento."],
};

export function ClosedScreen({ linkStatus }: { linkStatus: string | null }) {
  const [title, text] = (linkStatus && CLOSED_COPY[linkStatus]) || (linkStatus ? ["Produto indisponível", "Este produto não está aceitando pagamentos no momento."] : ["Produto não encontrado", "Confira o link e tente de novo."]);
  return (
    <CheckoutShell mode="gray">
      <StatePanel icon={<PackageX size={22} aria-hidden="true" />} title={title} text={text} />
      <CheckoutFoot />
    </CheckoutShell>
  );
}

export function LoadErrorScreen({ onRetry, title = "Não foi possível abrir o checkout" }: { onRetry: () => void; title?: string }) {
  return (
    <CheckoutShell mode="gray">
      <StatePanel icon={<WifiOff size={22} aria-hidden="true" />} title={title} text="Confira sua conexão e tente de novo. Nada foi cobrado.">
        <div className="ck-actions"><button type="button" className="ck-btn" data-primary="true" data-wide="true" onClick={onRetry}><RefreshCw size={16} aria-hidden="true" /> Tentar de novo</button></div>
      </StatePanel>
      <CheckoutFoot />
    </CheckoutShell>
  );
}

/* ── Pagamento aberto (Pix ou boleto) ── */
function useSecondsLeft(expiresAt: number | null): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!expiresAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);
  return expiresAt ? Math.max(0, Math.round((expiresAt - now) / 1000)) : null;
}
const clock = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
/** No celular a pessoa copia o código (não dá para ler o QR da própria tela), então o QR começa recolhido. */
const startsWithQr = () => typeof window === "undefined" || typeof window.matchMedia !== "function" || window.matchMedia("(min-width: 640px)").matches;

export function PendingScreen({ product, record, onChangeMethod }: { product: CheckoutProduct; record: PaymentRecord; onChangeMethod: () => void }) {
  const display = parsePaymentPayload(record.method, record.payload);
  const [copied, setCopied] = useState<"pix" | "boleto" | "failed" | null>(null);
  const [showQr, setShowQr] = useState(startsWithQr);
  const copy = async (text: string, kind: "pix" | "boleto") => {
    const ok = await copyText(text);
    setCopied(ok ? kind : "failed");
    if (ok) window.setTimeout(() => setCopied((current) => (current === kind ? null : current)), 3000);
  };
  const until = display.expiresAt ? new Date(display.expiresAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : null;
  const left = useSecondsLeft(record.method === "pix" ? display.expiresAt : null);
  const span = display.expiresAt ? Math.max(1, Math.round((display.expiresAt - record.savedAt) / 1000)) : null;
  const isPix = record.method === "pix";

  const timer = left !== null && left > 0 && span !== null ? (
    <div className="ck-expire">
      <p>O código vence em <strong className="ck-num" role="timer" aria-label="Tempo para pagar">{left >= 3600 ? `${Math.floor(left / 3600)} h ${Math.floor((left % 3600) / 60)} min` : clock(left)}</strong></p>
      <span className="ck-expire-track" aria-hidden="true"><span style={{ width: `${Math.min(100, (left / span) * 100)}%` }} /></span>
    </div>
  ) : null;

  return (
    <main className="ck-stage">
      <div className="ck-paybox" data-method={record.method} data-qr={isPix && display.pixCode && showQr ? "true" : undefined}>
        {/* Lado do QR (computador). No celular ele aparece embaixo, recolhido. */}
        {isPix && display.pixCode && showQr && (
          <div className="ck-qr-side">
            <span className="ck-eyebrow"><QrCode size={13} aria-hidden="true" />QR Code Pix</span>
            <div className="ck-qr-tile"><QRCodeSVG value={display.pixCode} size={208} title="QR Code do Pix" marginSize={0} /></div>
            <p className="ck-qr-help">Abra o app do banco, escolha pagar com Pix e aponte a câmera.</p>
          </div>
        )}

        <div className="ck-paybox-main">
          <div className="ck-pay-hero">
            <p className="ck-pay-product">{product.name}</p>
            <p className="ck-pending-total ck-num">{formatBRL(record.total)}</p>
            <p className="ck-wait" role="status"><span className="ck-pulse" aria-hidden="true" /> Aguardando o pagamento</p>
          </div>
          {timer}

          {isPix && (
            <div className="ck-panel">
              <h1 className="ck-panel-title">Pague com Pix</h1>
              {display.pixCode ? (
                <>
                  <div className="ck-code-row">
                    <button type="button" className="ck-cta" data-done={copied === "pix"} onClick={() => void copy(display.pixCode!, "pix")}>
                      {copied === "pix" ? <><Check size={18} aria-hidden="true" /> Código copiado</> : <><Copy size={16} aria-hidden="true" /> Copiar código Pix</>}
                    </button>
                    <input className="ck-input ck-input-mono" readOnly value={display.pixCode} aria-label="Código Pix copia e cola" onFocus={(event) => event.currentTarget.select()} />
                  </div>
                  {copied === "failed" && <p className="ck-msg" data-tone="error" role="alert">Não deu para copiar sozinho. Toque no código acima e copie.</p>}
                  {!showQr && (
                    <p className="ck-qr-toggle"><button type="button" className="ck-link-btn" onClick={() => setShowQr(true)}><QrCode size={15} aria-hidden="true" />Mostrar o QR Code</button></p>
                  )}
                  <ol className="ck-steps">
                    <li><span>01</span>Abra o app do seu banco e escolha pagar com Pix.</li>
                    <li><span>02</span>Escolha Pix Copia e Cola e cole o código (ou leia o QR Code).</li>
                    <li><span>03</span>Confirme o pagamento. Esta página atualiza sozinha.</li>
                  </ol>
                  {until && <p className="ck-msg ck-center-text">O código vale até {until}.</p>}
                </>
              ) : (
                <p className="ck-msg ck-center-text">O código Pix ainda não chegou. Aguarde alguns segundos: esta página atualiza sozinha.</p>
              )}
            </div>
          )}

          {record.method === "boleto" && (
            <div className="ck-panel">
              <h1 className="ck-panel-title">Seu boleto foi gerado</h1>
              <div className="ck-code-row">
                {display.boletoUrl && <a className="ck-cta" href={display.boletoUrl} target="_blank" rel="noopener noreferrer"><FileText size={16} aria-hidden="true" /> Abrir boleto <ExternalLink size={14} aria-hidden="true" /></a>}
                {display.boletoCode && (
                  <>
                    <input className="ck-input ck-input-mono" readOnly value={display.boletoCode} aria-label="Código de barras do boleto" onFocus={(event) => event.currentTarget.select()} />
                    <button type="button" className="ck-btn" data-wide="true" onClick={() => void copy(display.boletoCode!, "boleto")}>
                      {copied === "boleto" ? <><Check size={16} aria-hidden="true" /> Código copiado</> : <><Copy size={16} aria-hidden="true" /> Copiar código de barras</>}
                    </button>
                  </>
                )}
              </div>
              {copied === "failed" && <p className="ck-msg" data-tone="error" role="alert">Não deu para copiar sozinho. Toque no código acima e copie.</p>}
              <p className="ck-msg ck-center-text" style={{ marginTop: 14 }}>O banco leva até 3 dias úteis para confirmar. Seu acesso é liberado assim que a confirmação chegar, e esta página atualiza sozinha enquanto estiver aberta.{until ? ` Vencimento: ${until}.` : ""}</p>
            </div>
          )}

          <div className="ck-paybox-foot">
            <button type="button" className="ck-link-btn" onClick={onChangeMethod}>Escolher outra forma de pagamento</button>
            <p className="ck-msg">Se já pagou este {record.method === "boleto" ? "boleto" : "código"}, não pague de novo: a confirmação chega sozinha.</p>
          </div>
        </div>
      </div>
    </main>
  );
}

/* ── Resultado ── */
export const CheckDraw = () => (
  <svg className="ck-draw" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);

export function ApprovedScreen({ product, record }: { product: CheckoutProduct; record: PaymentRecord }) {
  return (
    <StatePanel icon={<CheckDraw />} tone="ok" title="Pagamento confirmado" text="Seu pedido foi aprovado. O acesso vai para o e-mail da compra.">
      <dl className="ck-summary">
        <div><dt>Produto</dt><dd>{product.name}</dd></div>
        <div><dt>Valor pago</dt><dd className="ck-num">{formatBRL(record.total)}</dd></div>
        <div><dt>E-mail da compra</dt><dd>{record.email}</dd></div>
      </dl>
      <PostPurchaseOffer transactionId={record.transactionId} />
      <div className="ck-actions"><Link className="ck-btn" data-primary="true" data-wide="true" to={`/obrigado?tx=${encodeURIComponent(record.transactionId)}`}>Ver detalhes da compra</Link></div>
    </StatePanel>
  );
}

export function FailedScreen({ kind, onRetry }: { kind: "failed" | "expired"; onRetry: () => void }) {
  const expired = kind === "expired";
  return (
    <StatePanel icon={<AlertCircle size={24} aria-hidden="true" />} tone="error"
      title={expired ? "O prazo do pagamento acabou" : "Pagamento não aprovado"}
      text={expired ? "O código venceu e nada foi cobrado. Gere um novo para continuar." : "O pagamento não foi concluído e nada foi cobrado. Confira os dados ou escolha outra forma de pagamento."}>
      <div className="ck-actions"><button type="button" className="ck-btn" data-primary="true" data-wide="true" onClick={onRetry}><RefreshCw size={16} aria-hidden="true" /> {expired ? "Gerar novo pagamento" : "Voltar ao checkout"}</button></div>
    </StatePanel>
  );
}
