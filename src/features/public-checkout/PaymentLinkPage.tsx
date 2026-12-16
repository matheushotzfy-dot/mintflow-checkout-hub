import { useQuery } from "@tanstack/react-query";
import { CalendarX2, ImageIcon, Link2, Link2Off, Lock, TicketX, TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { Seo } from "@/components/Seo";
import { supabase } from "@/integrations/supabase/client";
import { CheckoutFoot, CheckoutShell } from "./components/CheckoutShell";
import { LoadErrorScreen, StatePanel } from "./components/Screens";
import { loadPaymentLink, type PublicPaymentLink } from "./loadPaymentLink";
import { formatBRL } from "./pricing";
import { safeCheckoutSlug } from "./slug";
import { readJson, writeJson } from "./storage";

const PAYMENT_LINK_QUERY_KEY = "public-payment-link";

/** O contador de cliques do vendedor soma uma vez por visita, não a cada recarga da página. */
function useCountClickOnce(slug: string | null, enabled: boolean) {
  useEffect(() => {
    if (!slug || !enabled) return;
    const key = `vp-pl-click:${slug}`;
    if (readJson("session", key)) return;
    writeJson("session", key, 1);
    void supabase.rpc("increment_payment_link_clicks", { _slug: slug }).then(() => null, () => null);
  }, [slug, enabled]);
}

function ClosedState({ icon, title, text }: { icon: "missing" | "expired" | "exhausted"; title: string; text: string }) {
  const Icon = icon === "expired" ? CalendarX2 : icon === "exhausted" ? TicketX : Link2Off;
  return (
    <CheckoutShell mode="gray">
      <StatePanel icon={<Icon size={22} aria-hidden="true" />} title={title} text={text} />
      <CheckoutFoot label="Pagamento VetzPay" />
    </CheckoutShell>
  );
}

function Skeleton() {
  return (
    <CheckoutShell mode="gray">
      <div className="ck-split" role="status" aria-label="Carregando o link de pagamento">
        <div className="ck-order"><div className="ck-order-in">
          <div className="ck-skel" style={{ height: 14, width: "40%", marginBottom: 28 }} />
          <div className="ck-skel" style={{ height: 22, width: "60%", marginBottom: 14 }} />
          <div className="ck-skel" style={{ height: 34, width: "45%" }} />
        </div></div>
        <div className="ck-formcol"><div className="ck-form">
          <div className="ck-skel" style={{ height: 64 }} /><div className="ck-skel" style={{ height: 120 }} /><div className="ck-skel" style={{ height: 52 }} />
        </div></div>
      </div>
    </CheckoutShell>
  );
}

export function methodsText(link: Pick<PublicPaymentLink, "acceptPix" | "acceptCard">): string {
  if (link.acceptPix && link.acceptCard) return "Aceita Pix ou cartão de crédito";
  if (link.acceptCard) return "Aceita cartão de crédito";
  if (link.acceptPix) return "Aceita Pix";
  return "Nenhuma forma de pagamento liberada";
}

function LinkView({ link }: { link: PublicPaymentLink }) {
  const remaining = link.maxUses !== null ? Math.max(link.maxUses - link.currentUses, 0) : null;
  return (
    <CheckoutShell mode="gray">
      <Seo title={`${link.title} · Pagar`} description={link.description ?? `Cobrança de ${formatBRL(link.amount)}`} path={`/pl/${link.slug}`} noindex image={/^https:\/\//i.test(link.coverUrl ?? "") ? link.coverUrl : undefined} />
      <main className="ck-split">
        <section className="ck-order" aria-label="Cobrança">
          <div className="ck-order-in">
            <div className="ck-merchant">
              <span className="ck-merchant-mark" aria-hidden="true"><Link2 size={12} /></span>
              <span className="ck-merchant-name">Link de pagamento</span>
              <span className="ck-merchant-safe"><Lock size={12} aria-hidden="true" />Conexão segura</span>
            </div>
            <header className="ck-head">
              <div className="ck-thumb" data-empty={link.coverUrl ? undefined : "true"} aria-hidden="true">{link.coverUrl ? <img src={link.coverUrl} alt="" /> : <span>{link.title.trim().charAt(0).toUpperCase() || <ImageIcon size={22} />}</span>}</div>
              <div className="ck-head-text">
                <h1 className="ck-title">{link.title}</h1>
                <p className="ck-head-price ck-num"><strong>{formatBRL(link.amount)}</strong></p>
              </div>
            </header>
            {link.description && <p className="ck-desc">{link.description}</p>}
          </div>
        </section>

        <div className="ck-formcol">
          <div className="ck-form">
            <div className="ck-note" data-tone="warn" role="status">
              <TriangleAlert className="ck-note-icon" size={18} aria-hidden="true" />
              <div><strong>Pagamentos indisponíveis agora</strong><p>Este link ainda não está recebendo pagamentos. Nada será cobrado. Fale com quem enviou o link.</p></div>
            </div>
            <div className="ck-receipt" data-open="true" data-static="true">
              <div className="ck-receipt-body">
                <h2>Resumo da cobrança</h2>
                <ul className="ck-lines">
                  <li className="ck-line"><span className="ck-line-name">{link.title}</span><span className="ck-line-price ck-num">{formatBRL(link.amount)}</span></li>
                </ul>
                <div className="ck-total">
                  <span className="ck-total-label">Total</span>
                  <span className="ck-total-value ck-num">{formatBRL(link.amount)}</span>
                </div>
                <p className="ck-total-sub">{methodsText(link)}{remaining !== null ? ` · ${remaining} ${remaining === 1 ? "vaga" : "vagas"}` : ""}</p>
              </div>
            </div>
            <div className="ck-pay" data-static="true">
              <button type="button" className="ck-cta" disabled aria-describedby="pl-cta-help"><Lock size={16} aria-hidden="true" />Pagamento indisponível</button>
              <p id="pl-cta-help" className="ck-cta-help">Quando o pagamento estiver ativo, este link passa a funcionar sozinho.</p>
            </div>
          </div>
        </div>
        <CheckoutFoot label="Pagamento VetzPay" />
      </main>
    </CheckoutShell>
  );
}

export function PaymentLinkPage({ slug }: { slug: string | undefined }) {
  const safeSlug = safeCheckoutSlug(slug);
  const query = useQuery({
    queryKey: [PAYMENT_LINK_QUERY_KEY, safeSlug],
    queryFn: () => (safeSlug ? loadPaymentLink(safeSlug) : Promise.resolve({ kind: "missing" as const })),
    staleTime: 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
  useCountClickOnce(safeSlug, query.data?.kind === "ready");

  if (query.isPending) return <Skeleton />;
  if (query.isError) return <LoadErrorScreen title="Não foi possível abrir o link" onRetry={() => void query.refetch()} />;
  const result = query.data;
  if (result.kind === "ready") return <LinkView link={result.link} />;
  if (result.kind === "blocked") return <ClosedState icon="missing" title="Este link está indisponível" text="Não é possível pagar por este link agora. Fale com quem enviou." />;
  if (result.kind === "expired") return <ClosedState icon="expired" title="Este link venceu" text="O prazo para pagar por este link acabou. Peça um novo link a quem enviou." />;
  if (result.kind === "exhausted") return <ClosedState icon="exhausted" title="Este link esgotou" text="O limite de pagamentos por este link foi atingido. Peça um novo link a quem enviou." />;
  return <ClosedState icon="missing" title="Link não encontrado" text="Este link de pagamento não existe ou foi desativado pelo vendedor." />;
}
