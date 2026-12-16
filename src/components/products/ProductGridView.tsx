import { memo, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { Check, Copy, Crosshair, Palette, Pencil } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ProductActionsMenu, type ProductMenuHandlers } from "./ProductActionsMenu";
import {
  DELIVERY_LABELS,
  STATUS_META,
  getCheckoutLink,
  getEffectiveStatus,
  getProductRequirements,
  isCheckoutLive,
  type Product,
} from "./productPresentation";
import { VzvPager, VzvPanel, VzvStatus } from "@/components/vendas-ui";

/**
 * Catálogo de produtos em duas vistas: lista (padrão, uma linha por produto com preço, link do checkout e ações)
 * e cartões (capa grande, tamanho escolhido pela pessoa). As ações ficam sempre visíveis, sem depender de hover.
 */

const PAGE_SIZE = 24;

export type CatalogView = "list" | "grid";

type ProductGridViewProps = ProductMenuHandlers & {
  copiedId: string | null;
  products: Product[];
  view?: CatalogView;
  /** Lista sem o painel em volta (a página já põe os filtros e a lista no mesmo painel). */
  bare?: boolean;
  /** Classe, estilo e nível da grade, de `useCardZoom` (tamanho dos cartões escolhido pela pessoa). */
  grid?: { className: string; style: CSSProperties };
};

const shortenLink = (url: string) => {
  try {
    return getCheckoutLink(url).replace(/^https?:\/\//, "");
  } catch {
    return url;
  }
};

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

type ItemProps = ProductMenuHandlers & { product: Product; copied: boolean };

function useProductFacts(product: Product) {
  const effectiveStatus = getEffectiveStatus(product);
  const status = STATUS_META[effectiveStatus] ?? STATUS_META.inactive;
  const isDraft = effectiveStatus === "draft";
  const missingCount = isDraft ? getProductRequirements(product).filter((r) => !r.done).length : 0;
  const deliveryLabel = DELIVERY_LABELS[product.delivery_type] || product.delivery_type;
  const live = isCheckoutLive(product);
  const linkPreview = live && product.checkout_url ? shortenLink(product.checkout_url) : null;
  const initial = (product.name || "?").charAt(0).toUpperCase();
  return { status, isDraft, missingCount, deliveryLabel, live, linkPreview, initial };
}

function LinkChip({ product, copied, linkPreview, onCopy }: { product: Product; copied: boolean; linkPreview: string | null; onCopy: (p: Product) => void }) {
  if (!linkPreview) {
    return <span className="vzv-nolink">{product.checkout_url ? "O link abre quando o produto estiver ativo" : "Checkout ainda não publicado"}</span>;
  }
  return (
    <button type="button" onClick={() => onCopy(product)} title="Copiar link do checkout" className="vzv-link-chip" data-done={copied || undefined}>
      {copied ? <Check /> : <Copy />}
      <span>{copied ? "Link copiado" : linkPreview}</span>
    </button>
  );
}

const ProductRow = memo(function ProductRow({ product, copied, ...handlers }: ItemProps) {
  const navigate = useNavigate();
  const f = useProductFacts(product);
  return (
    <li className="vzv-prod">
      <span className="vzv-cover" aria-hidden>
        {product.image_url ? <img src={product.image_url} alt="" loading="lazy" decoding="async" /> : f.initial}
      </span>
      <div className="min-w-0">
        <div className="vzv-prod-name">
          <button type="button" className="vzv-prod-open" title={product.name || "Sem nome"} onClick={() => handlers.onEditProduct(product)}>{product.name || "Sem nome"}</button>
          <VzvStatus label={f.status.label} tone={f.status.tone} />
        </div>
        <div className="vzv-prod-meta">
          <span>{f.deliveryLabel}</span>
          {f.isDraft && f.missingCount > 0 && <span className="vzv-warn">{f.missingCount} {f.missingCount === 1 ? "pendência" : "pendências"}</span>}
          {!f.isDraft && product.affiliate_enabled && <span>Afiliados {product.affiliate_commission}%</span>}
        </div>
        <p className="vzv-prod-price-sm">{brl(Number(product.price))}</p>
      </div>
      <span className="vzv-prod-price">{brl(Number(product.price))}</span>
      <div className="vzv-prod-link"><LinkChip product={product} copied={copied} linkPreview={f.linkPreview} onCopy={handlers.onCopyLink} /></div>
      <div className="vzv-prod-actions">
        <button type="button" onClick={() => handlers.onEditProduct(product)} className="vzv-icon-btn" title="Editar produto" aria-label="Editar produto"><Pencil /></button>
        <button type="button" onClick={() => navigate(`/vendas/produtos/${product.id}/checkout-builder`, { state: { product } })} className="vzv-icon-btn vzv-hide-xs" title="Checkout builder" aria-label="Checkout builder"><Palette /></button>
        <button type="button" onClick={() => handlers.onOpenPixels(product)} className="vzv-icon-btn vzv-hide-xs" title="Pixels e rastreamento" aria-label="Pixels e rastreamento"><Crosshair /></button>
        <ProductActionsMenu copied={copied} product={product} triggerClassName="vzv-icon-btn" {...handlers} />
      </div>
    </li>
  );
});

const ProductCard = memo(function ProductCard({ product, copied, ...handlers }: ItemProps) {
  const navigate = useNavigate();
  const f = useProductFacts(product);
  return (
    <article className="vzv-card">
      <div className="vzv-card-media">
        {product.image_url ? <img src={product.image_url} alt="" loading="lazy" decoding="async" /> : <span aria-hidden className="vzv-cover-letter">{f.initial}</span>}
        <div className="vzv-card-tags"><VzvStatus label={f.status.label} tone={f.status.tone} /></div>
      </div>
      <div className="vzv-card-body">
        <h3 className="vzv-card-title" title={product.name || "Sem nome"}>{product.name || "Sem nome"}</h3>
        <div className="vzv-prod-meta" style={{ marginTop: 0 }}>
          <span>{f.deliveryLabel}</span>
          {f.isDraft && f.missingCount > 0 && <span className="vzv-warn">{f.missingCount} {f.missingCount === 1 ? "pendência" : "pendências"}</span>}
          {!f.isDraft && product.affiliate_enabled && <span>Afiliados {product.affiliate_commission}%</span>}
        </div>
        <span className="vzv-card-price">{brl(Number(product.price))}</span>
        <div><LinkChip product={product} copied={copied} linkPreview={f.linkPreview} onCopy={handlers.onCopyLink} /></div>
        <div className="vzv-card-foot">
          <button type="button" onClick={() => handlers.onEditProduct(product)} className="vzv-btn vzv-btn--sm"><Pencil />Editar</button>
          <button type="button" onClick={() => navigate(`/vendas/produtos/${product.id}/checkout-builder`, { state: { product } })} className="vzv-icon-btn" title="Checkout builder" aria-label="Checkout builder"><Palette /></button>
          <button type="button" onClick={() => handlers.onOpenPixels(product)} className="vzv-icon-btn" title="Pixels e rastreamento" aria-label="Pixels e rastreamento"><Crosshair /></button>
          <ProductActionsMenu copied={copied} product={product} triggerClassName="vzv-icon-btn" {...handlers} />
        </div>
      </div>
    </article>
  );
});

export function ProductGridView({ products, copiedId, grid, view = "list", bare, ...handlers }: ProductGridViewProps) {
  const [page, setPage] = useState(1);

  useEffect(() => { setPage(1); }, [products.length]);

  const totalPages = Math.max(1, Math.ceil(products.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = useMemo(
    () => products.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [products, currentPage],
  );
  const pager = products.length > PAGE_SIZE ? <VzvPager page={currentPage} pageSize={PAGE_SIZE} total={products.length} onPage={setPage} /> : null;

  if (view === "grid") {
    return (
      <div className="flex flex-col gap-4">
        <div {...(grid ?? { className: "vzv-grid" })} style={{ ...(grid?.style ?? {}), gap: 14 }}>
          {paged.map((product) => <ProductCard key={product.id} product={product} copied={copiedId === product.id} {...handlers} />)}
        </div>
        {pager && <VzvPanel as="div">{pager}</VzvPanel>}
      </div>
    );
  }

  const list = (
    <>
      <div className="vzv-cat-head" aria-hidden>
        <span />
        <span>Produto</span>
        <span className="is-num">Preço</span>
        <span>Link do checkout</span>
        <span />
      </div>
      <ul className="vzv-cat">
        {paged.map((product) => <ProductRow key={product.id} product={product} copied={copiedId === product.id} {...handlers} />)}
      </ul>
      {pager}
    </>
  );
  return bare ? list : <VzvPanel label="Produtos">{list}</VzvPanel>;
}
