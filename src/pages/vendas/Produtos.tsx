import { useCallback, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { LayoutGrid, List, Package, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Seo } from "@/components/Seo";
import PixelSettingsDialog from "@/components/PixelSettingsDialog";
import { ProductGridView, type CatalogView } from "@/components/products/ProductGridView";
import type { Product } from "@/components/products/productPresentation";
import { getCheckoutLink, getEffectiveStatus, isCheckoutLive } from "@/components/products/productPresentation";
import { SectionTabs } from "@/components/seller-ui/SectionTabs";
import { CardZoomControl, useCardZoom } from "@/components/seller-ui/CardZoom";
import { VzvEmpty, VzvHead, VzvPanel, VzvSearch, VzvSkeletonRows, VzvTabs } from "@/components/vendas-ui";
import { useAuth } from "@/hooks/useAuth";
import { useProducts } from "@/hooks/useQueryData";
import { supabase } from "@/integrations/supabase/client";
import { ConfirmDialog } from "@/components/seller-ui/confirm";

type FilterTab = "all" | "active" | "draft" | "pending_review" | "inactive";

export default function Produtos() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: products = [], refetch: loadProducts, isLoading: productsLoading } = useProducts();

  const [pixelProduct, setPixelProduct] = useState<Product | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  // A busca global (Ctrl-K) chega aqui com `?q=`; só lê a URL na entrada (mudar a query remonta a página).
  const [params] = useSearchParams();
  const zoom = useCardZoom("products");
  // Lista ou cartões: a escolha fica neste aparelho.
  const [view, setView] = useState<CatalogView>(() => { try { return localStorage.getItem("vzv-products-view") === "grid" ? "grid" : "list"; } catch { return "list"; } });
  const pickView = (v: CatalogView) => { setView(v); try { localStorage.setItem("vzv-products-view", v); } catch { /* sem armazenamento */ } };
  const [search, setSearch] = useState(() => (params.get("q") ?? "").trim().slice(0, 120));
  const [tab, setTab] = useState<FilterTab>("all");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [clearDraftsOpen, setClearDraftsOpen] = useState(false);
  const [clearingDrafts, setClearingDrafts] = useState(false);

  // Pre-compute effective status for every product (handles auto-draft).
  const productsWithStatus = useMemo(
    () => products.map((p) => ({ product: p, eff: getEffectiveStatus(p) })),
    [products]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return productsWithStatus
      .filter(({ product, eff }) => {
        if (tab !== "all" && eff !== tab) return false;
        return !q || product.name.toLowerCase().includes(q) || product.description?.toLowerCase().includes(q);
      })
      .map(({ product }) => product);
  }, [productsWithStatus, search, tab]);

  const counts = useMemo(() => {
    const c: Record<"active" | "draft" | "pending_review" | "inactive", number> = { active: 0, draft: 0, pending_review: 0, inactive: 0 };
    for (const { eff } of productsWithStatus) {
      if (eff in c) c[eff as keyof typeof c]++;
    }
    return c;
  }, [productsWithStatus]);

  // "Rascunho" na tela inclui produto ativo com dados faltando; só quem tem status "draft" no banco
  // nunca foi publicado e pode ser apagado de vez. O resto pode ter histórico de vendas e fica de fora.
  const draftIds = useMemo(
    () => products.filter((p) => p.status === "draft").map((p) => p.id),
    [products]
  );
  const incompleteActive = useMemo(
    () => productsWithStatus.filter((p) => p.eff === "draft" && p.product.status !== "draft").length,
    [productsWithStatus]
  );

  const tabs = [
    { label: "Todos", value: "all" as const, count: products.length },
    { label: "Ativos", value: "active" as const, count: counts.active },
    { label: "Rascunhos", value: "draft" as const, count: counts.draft },
    { label: "Em revisão", value: "pending_review" as const, count: counts.pending_review },
    { label: "Pausados", value: "inactive" as const, count: counts.inactive },
  ];

  const handleEditProduct = useCallback((product: Product) => navigate(`/vendas/produtos/${product.id}/editar`), [navigate]);
  const handleOpenMembers = useCallback((product: Product) => navigate(`/vendas/conteudo/${product.id}/builder`), [navigate]);
  const handleOpenCheckout = useCallback((product: Product) => {
    if (!isCheckoutLive(product)) {
      toast.info("O checkout ficará público quando o produto estiver ativo.");
      return;
    }
    const url = getCheckoutLink(product.checkout_url);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  }, []);
  const handleCopyLink = useCallback(async (product: Product) => {
    if (!isCheckoutLive(product)) {
      toast.info("O link ficará disponível quando o produto estiver ativo.");
      return;
    }
    try {
      await navigator.clipboard.writeText(getCheckoutLink(product.checkout_url));
      setCopiedId(product.id);
      toast.success("Link copiado!");
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.error("Não foi possível copiar o link.");
    }
  }, []);
  const confirmDelete = async () => {
    if (!user || !deleteTarget) return;
    setDeleting(true);
    // Soft delete: keep record for admin audit (sales, customers, history)
    const { error } = await supabase
      .from("products")
      .update({ deleted_at: new Date().toISOString(), status: "inactive" })
      .eq("id", deleteTarget)
      .eq("user_id", user.id);
    setDeleting(false);
    setDeleteTarget(null);
    if (error) { toast.error("Erro ao excluir produto"); return; }
    toast.success("Produto removido");
    await loadProducts();
  };

  const confirmClearDrafts = async () => {
    if (!user || draftIds.length === 0) return;
    setClearingDrafts(true);
    // Drafts can be hard-deleted (no sales history)
    const { error } = await supabase.from("products").delete().in("id", draftIds).eq("user_id", user.id).eq("status", "draft");
    setClearingDrafts(false);
    setClearDraftsOpen(false);
    if (error) { toast.error("Erro ao limpar rascunhos"); return; }
    toast.success(draftIds.length === 1 ? "Rascunho excluído" : `${draftIds.length} rascunhos excluídos`);
    await loadProducts();
  };

  const handleDuplicate = useCallback(async (product: Product) => {
    if (!user) return;
    const slug = crypto.randomUUID().slice(0, 8);
    const checkoutUrl = `${window.location.origin}/pay/${slug}`;
    const { error } = await supabase.from("products").insert({
      user_id: user.id,
      name: `${product.name} (cópia)`,
      description: product.description,
      price: product.price,
      status: "pending_review",
      image_url: product.image_url,
      display_name: product.display_name,
      delivery_type: product.delivery_type,
      checkout_url: checkoutUrl,
      checkout_pix_enabled: product.checkout_pix_enabled,
      checkout_credit_card_enabled: product.checkout_credit_card_enabled,
      checkout_boleto_enabled: product.checkout_boleto_enabled,
    });
    if (error) { toast.error("Erro ao duplicar produto"); return; }
    toast.success("Produto duplicado! Aguardando revisão.");
    await loadProducts();
  }, [user, loadProducts]);

  const handleToggleStatus = useCallback(async (product: Product) => {
    if (!user) return;
    const next = product.status === "active" ? "inactive" : "active";
    const { error } = await supabase
      .from("products")
      .update({ status: next })
      .eq("id", product.id)
      .eq("user_id", user.id);
    if (error) { toast.error(/^A equipe /.test(error.message ?? "") ? error.message : "Não foi possível mudar a situação do produto. Tente de novo."); return; }
    toast.success(next === "active" ? "Vendas reativadas" : "Vendas pausadas. O link de venda fica fora do ar.");
    await loadProducts();
  }, [user, loadProducts]);

  const handleDeleteProduct = useCallback((product: Product) => setDeleteTarget(product.id), []);
  const handleOpenPixels = useCallback((product: Product) => setPixelProduct(product), []);

  const menuHandlers = useMemo(() => ({
    onCopyLink: handleCopyLink,
    onDeleteProduct: handleDeleteProduct,
    onEditProduct: handleEditProduct,
    onOpenCheckout: handleOpenCheckout,
    onOpenMembers: handleOpenMembers,
    onOpenPixels: handleOpenPixels,
    onDuplicateProduct: handleDuplicate,
    onToggleStatus: handleToggleStatus,
  }), [handleCopyLink, handleDeleteProduct, handleEditProduct, handleOpenCheckout, handleOpenMembers, handleOpenPixels, handleDuplicate, handleToggleStatus]);

  const showClearDraftsBtn = tab === "draft" && draftIds.length > 0;
  const hasFilter = search.trim() !== "" || tab !== "all";
  const goNew = () => navigate("/vendas/produtos/novo/editar");

  return (
    <div className="vzv-page vp-fade">
      <Seo title="Produtos | CoinPag" description="Gerencie seu catálogo, checkouts e área de membros." path="/vendas/produtos" noindex />

      <SectionTabs section="products" />
      <VzvHead
        trail="Produtos / Catálogo"
        title="Produtos"
        sub="Tudo o que você vende. Cada produto tem o próprio checkout, pixels e área de membros."
        actions={
          <>
            {showClearDraftsBtn && (
              <button type="button" onClick={() => setClearDraftsOpen(true)} className="vzv-btn">
                <Trash2 />
                Limpar rascunhos
                <span className="vzv-tab-count">{draftIds.length}</span>
              </button>
            )}
            <button type="button" onClick={goNew} className="vzv-btn vzv-btn--primary">
              <Plus />
              Novo produto
            </button>
          </>
        }
      />

      {(() => {
        const showFilters = products.length > 0 || productsLoading;
        const filterBar = showFilters && (
          <>
            <div className="vzv-panel-bar">
              <VzvTabs<FilterTab>
                label="Filtrar produtos por situação"
                value={tab}
                options={tabs.map((t) => ({ value: t.value, label: t.label, count: t.count }))}
                onChange={setTab}
              />
            </div>
            <div className="vzv-toolbar">
              <VzvSearch label="Buscar produtos" value={search} onChange={setSearch} placeholder="Nome ou descrição" />
              <div className="flex items-center gap-2">
                {view === "grid" && <CardZoomControl zoom={zoom} what="produtos" />}
                <div className="vzv-seg" role="group" aria-label="Como mostrar os produtos">
                  <button type="button" aria-pressed={view === "list"} aria-label="Lista" title="Lista" onClick={() => pickView("list")}><List /></button>
                  <button type="button" aria-pressed={view === "grid"} aria-label="Cartões" title="Cartões" onClick={() => pickView("grid")}><LayoutGrid /></button>
                </div>
              </div>
            </div>
          </>
        );
        const body = productsLoading ? (
          <VzvSkeletonRows rows={6} height={52} />
        ) : filtered.length === 0 ? (
          hasFilter ? (
            <VzvEmpty
              icon={<Package />}
              title="Nenhum produto encontrado"
              text="Nada bate com esse filtro ou busca. Limpe os filtros para ver o catálogo inteiro."
              action={<button type="button" className="vzv-btn" onClick={() => { setSearch(""); setTab("all"); }}>Limpar filtros</button>}
            />
          ) : (
            <VzvEmpty
              icon={<Package />}
              title="Seu catálogo está vazio"
              text="Crie o primeiro produto, defina preço e entrega e publique o checkout para começar a vender."
              action={<button type="button" className="vzv-btn vzv-btn--primary" onClick={goNew}><Plus />Criar primeiro produto</button>}
            />
          )
        ) : null;
        if (body || view === "list") {
          return (
            <VzvPanel label="Produtos">
              {filterBar}
              {body ?? <ProductGridView bare copiedId={copiedId} products={filtered} grid={zoom.grid} view="list" {...menuHandlers} />}
            </VzvPanel>
          );
        }
        return (
          <>
            <VzvPanel>{filterBar}</VzvPanel>
            <ProductGridView copiedId={copiedId} products={filtered} grid={zoom.grid} view="grid" {...menuHandlers} />
          </>
        );
      })()}

      {/* Pixels e rastreamento */}
      {pixelProduct && (
        <PixelSettingsDialog product={pixelProduct} open={!!pixelProduct} onOpenChange={(open) => { if (!open) setPixelProduct(null); }} />
      )}

      {/* Excluir um produto */}
      <ConfirmDialog
        open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }} busy={deleting}
        title="Excluir este produto?" confirmLabel="Excluir produto" cancelLabel="Manter produto"
        description={<><span className="block break-words font-semibold text-foreground">{products.find((p) => p.id === deleteTarget)?.name}</span>O produto sai do catálogo e o checkout deixa de abrir. O histórico das vendas já feitas continua guardado.</>}
        onConfirm={confirmDelete}
      />

      {/* Limpar rascunhos */}
      <ConfirmDialog
        open={clearDraftsOpen} onOpenChange={setClearDraftsOpen} busy={clearingDrafts}
        title={`Excluir ${draftIds.length} ${draftIds.length === 1 ? "rascunho" : "rascunhos"}?`}
        confirmLabel={draftIds.length === 1 ? "Excluir rascunho" : `Excluir ${draftIds.length} rascunhos`} cancelLabel="Manter rascunhos"
        description={<>São produtos que você não terminou de criar e que nunca foram publicados. Eles somem de vez e não dá para desfazer.{incompleteActive > 0 && (
          <span className="mt-2 block">
            {incompleteActive === 1 ? "1 produto ativo com dados faltando fica de fora" : `${incompleteActive} produtos ativos com dados faltando ficam de fora`}, porque pode haver vendas ligadas a {incompleteActive === 1 ? "ele" : "eles"}. Edite ou exclua {incompleteActive === 1 ? "esse produto" : "esses produtos"} um por um.
          </span>
        )}</>}
        onConfirm={confirmClearDrafts}
      />
    </div>
  );
}
