/**
 * Checkouts: a página de pagamento de cada produto ativo.
 * Personalizar abre o construtor de checkout (a única tela que grava aparência, formas de pagamento e ofertas,
 * com prévia da página de verdade). Cupons ficam em Marketing → Cupons; aqui só aparece o resumo.
 */
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Check, Copy, ExternalLink, Package, Palette, Plus, Ticket } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useCoupons, useProducts } from "@/hooks/useQueryData";
import { Seo } from "@/components/Seo";
import { SectionTabs } from "@/components/seller-ui/SectionTabs";
import { VzvEmpty, VzvHead, VzvMethod, VzvNote, VzvPanel, VzvSkeletonRows, VzvStatus } from "@/components/vendas-ui";
import { couponState } from "@/components/marketing/couponMeta";
import { checkoutMethods, getCheckoutLink, type AllowedMethods } from "@/components/products/productPresentation";
import { copyText } from "@/features/public-checkout/copyText";
import { defaultCheckoutProcessor } from "@/features/public-checkout/processor";
import type { Tables } from "@/integrations/supabase/types";

type Product = Tables<"products">;

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function Checkout() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: products = [], isLoading, isError, refetch } = useProducts();
  const { data: coupons = [] } = useCoupons();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const { data: allowed = null } = useQuery({
    queryKey: ["my-payment-methods", user?.id],
    enabled: !!user?.id,
    staleTime: 60_000,
    queryFn: async (): Promise<AllowedMethods> => {
      const { data, error } = await supabase.from("profiles").select("pix_enabled, boleto_enabled, credit_card_enabled").eq("user_id", user!.id).maybeSingle();
      if (error) throw error;
      return { pix: !!data?.pix_enabled, boleto: !!data?.boleto_enabled, card: !!data?.credit_card_enabled };
    },
  });

  const activeProducts = useMemo(() => products.filter((p) => p.status === "active" && !p.deleted_at), [products]);
  const usableCoupons = useMemo(() => coupons.filter((c) => couponState(c) === "active"), [coupons]);
  const couponsFor = (productId: string) => usableCoupons.filter((c) => c.product_id === productId || c.product_id === null).length;

  const openBuilder = (p: Product) => navigate(`/vendas/produtos/${p.id}/checkout-builder`, { state: { product: p } });
  const copyLink = async (p: Product) => {
    const link = p.checkout_url ? getCheckoutLink(p.checkout_url) : "";
    if (!link) return;
    if (await copyText(link)) {
      toast.success("Link do checkout copiado.");
      setCopiedId(p.id);
      window.setTimeout(() => setCopiedId((id) => (id === p.id ? null : id)), 2000);
    } else {
      toast.error("Não foi possível copiar. Abra o checkout e copie o endereço do navegador.");
    }
  };
  const openCheckout = (p: Product) => {
    const link = p.checkout_url ? getCheckoutLink(p.checkout_url) : "";
    if (link) window.open(link, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="vzv-page vp-fade">
      <Seo title="Checkouts | CoinPag" description="A página de pagamento de cada produto." path="/vendas/checkout" noindex />

      <SectionTabs section="products" />
      <VzvHead
        trail="Produtos / Checkouts"
        title="Checkouts"
        sub="A página de pagamento de cada produto ativo. Cores, banners, formas de pagamento e ofertas se ajustam no construtor, com a prévia da página de verdade."
      />

      {!defaultCheckoutProcessor.available && (
        <VzvNote tone="warn">
          <b>Os pagamentos ainda não estão ligados.</b> A plataforma ainda não tem adquirente conectada. Os links já abrem e mostram o pedido, mas o comprador vê o aviso "Pagamentos indisponíveis agora" e nada é cobrado.
        </VzvNote>
      )}

      {isError ? (
        <VzvPanel>
          <VzvEmpty tone="danger" icon={<AlertCircle />} title="Não foi possível carregar seus produtos" text="Confira sua conexão e tente de novo."
            action={<button type="button" className="vzv-btn" onClick={() => void refetch()}>Tentar de novo</button>} />
        </VzvPanel>
      ) : isLoading ? (
        <VzvPanel label="Carregando checkouts"><VzvSkeletonRows rows={3} height={60} /></VzvPanel>
      ) : activeProducts.length === 0 ? (
        <VzvPanel label="Checkouts">
          <VzvEmpty
            icon={<Package />}
            title="Nenhum produto ativo"
            text="O checkout nasce junto com o produto. Ative um produto para personalizar a página de pagamento dele."
            action={<button type="button" className="vzv-btn vzv-btn--primary" onClick={() => navigate("/vendas/produtos")}><Plus />Ir para Produtos</button>}
          />
        </VzvPanel>
      ) : (
        <VzvPanel label="Checkouts">
          <div className="vzv-panel-bar" style={{ minHeight: 46 }}>
            <span className="vzv-stat-k" style={{ flex: 1 }}>{activeProducts.length} {activeProducts.length === 1 ? "checkout no ar" : "checkouts no ar"}</span>
          </div>
          <ul className="vzv-ck-list">
            {activeProducts.map((p) => {
              const methods = checkoutMethods(p, allowed);
              const couponCount = couponsFor(p.id);
              const link = p.checkout_url ? getCheckoutLink(p.checkout_url) : "";
              const copied = copiedId === p.id;
              return (
                <li key={p.id} className="vzv-ck">
                  <span className="vzv-cover" aria-hidden>
                    {p.image_url ? <img src={p.image_url} alt="" loading="lazy" decoding="async" /> : (p.name || "?").charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="vzv-prod-name">
                      <h3 title={p.name}>{p.name}</h3>
                      <span className="text-[13px] font-semibold tabular-nums text-muted-foreground">{brl(Number(p.price))}</span>
                    </div>
                    <div className="vzv-ck-pay">
                      {methods.length > 0
                        ? methods.map((m) => <VzvMethod key={m} method={m === "Pix" ? "pix" : m === "Cartão" ? "card" : "boleto"} />)
                        : <VzvStatus label="Sem forma de pagamento" tone="alert" />}
                      {p.checkout_timer_enabled && <span className="vzv-tag">Com timer</span>}
                      {couponCount > 0 && <span className="vzv-tag"><Ticket className="mr-1 h-3 w-3" />{couponCount} {couponCount === 1 ? "cupom" : "cupons"}</span>}
                    </div>
                  </div>
                  <div className="vzv-ck-side">
                    {link && (
                      <button type="button" onClick={() => void copyLink(p)} title="Copiar link do checkout" aria-label={`Copiar link do checkout de ${p.name}`} className="vzv-link-chip" data-done={copied || undefined}>
                        {copied ? <Check /> : <Copy />}
                        <span>{copied ? "Link copiado" : link.replace(/^https?:\/\//, "")}</span>
                      </button>
                    )}
                    {link && (
                      <button type="button" onClick={() => openCheckout(p)} className="vzv-icon-btn" title="Abrir checkout" aria-label={`Abrir o checkout de ${p.name} em uma nova aba`}><ExternalLink /></button>
                    )}
                    <button type="button" className="vzv-btn vzv-btn--sm" onClick={() => openBuilder(p)}><Palette />Personalizar</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </VzvPanel>
      )}

      {/* Cupons: só o resumo; criar e editar fica em Marketing → Cupons, com as regras completas. */}
      <section className="vzv-strip" aria-label="Cupons de desconto">
        <div className="vzv-strip-text">
          <h2>Cupons de desconto</h2>
          <p>
            {usableCoupons.length === 0
              ? "Nenhum cupom valendo agora. Crie e acompanhe seus cupons em Marketing."
              : <>{usableCoupons.length} {usableCoupons.length === 1 ? "cupom valendo" : "cupons valendo"} agora. O comprador digita o código no checkout ou abre o link com <span className="vzv-strip-code">?cupom=CODIGO</span>, que já aplica o desconto.</>}
          </p>
        </div>
        <Link to="/vendas/cupons" className="vzv-btn">{coupons.length === 0 ? "Criar cupom" : "Ver cupons"}</Link>
      </section>
    </div>
  );
}
