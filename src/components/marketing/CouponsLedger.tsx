import { Copy, Link2, MoreHorizontal, Pause, Pencil, Play, Plus, Trash2, Layers } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SellerMenuItem, sellerMenuContent } from "@/components/seller-ui/menu";
import { Badge, Empty, Skel, toneOf } from "@/components/integrations/vzi";
import type { ReactNode } from "react";
import { cn, formatCurrency } from "@/lib/utils";
import { STATE_META, couponState, discountLabel, expiryNote, type Coupon } from "./couponMeta";


export interface CouponsLedgerProps {
  coupons: Coupon[];
  productName: (id: string | null) => string;
  /** Link do checkout do produto (vazio se o produto não tem página pública). */
  productLink: (id: string | null) => string;
  loading: boolean;
  /** Há cupons, mas a busca ou o filtro não achou nenhum. */
  filtering: boolean;
  busyId: string | null;
  onCreate: () => void;
  onEdit: (c: Coupon) => void;
  onDuplicate: (c: Coupon) => void;
  onToggle: (c: Coupon) => void;
  onDelete: (c: Coupon) => void;
  onCopyCode: (c: Coupon) => void;
  onCopyLink: (c: Coupon) => void;
  onClearFilters: () => void;
  /** Filtros e busca, no topo do mesmo quadro. */
  toolbar?: ReactNode;
}

/** Cupons em tabela: o código (copiável, em mono) é o protagonista de cada linha. */
export function CouponsLedger(p: CouponsLedgerProps) {
  const now = Date.now();
  const body = () => {
    if (p.loading && p.coupons.length === 0) {
      return <div className="space-y-px" aria-busy="true">{Array.from({ length: 4 }, (_, i) => <Skel key={i} h={64} className="!rounded-none" />)}</div>;
    }
    if (p.coupons.length === 0) {
      return (
        <Empty
          icon={<Layers aria-hidden />}
          title={p.filtering ? "Nenhum cupom encontrado" : "Crie seu primeiro cupom"}
          text={p.filtering ? "Nenhum cupom bate com a busca ou com o filtro escolhido." : "Dê um código de desconto para campanhas, parcerias ou clientes que pediram uma condição melhor. O cliente digita no checkout."}
        >
          {p.filtering
            ? <button type="button" className="vzi-btn" onClick={p.onClearFilters}>Limpar filtros</button>
            : <button type="button" className="vzi-btn" data-v="primary" onClick={p.onCreate}><Plus strokeWidth={2.4} />Novo cupom</button>}
        </Empty>
      );
    }
    return (
      <>
        <div className="vzi-thead vzi-cp-cols" aria-hidden>
          <span>Cupom</span><span>Desconto</span><span>Resgates</span><span>Validade</span><span>Situação</span><span />
        </div>
        <ul aria-label="Cupons">
          {p.coupons.map((c) => {
            const st = couponState(c, now);
            const meta = STATE_META[st];
            const ex = expiryNote(c, now);
            const pct = c.max_uses ? Math.min(100, (c.current_uses / c.max_uses) * 100) : 0;
            const hasLink = !!c.product_id && !!p.productLink(c.product_id);
            const off = st !== "active";
            return (
              <li key={c.id} className={cn("vzi-row", p.busyId === c.id && "opacity-60")}>
                <div className="vzi-cp-grid">
                  <div className="min-w-0">
                    <button type="button" onClick={() => p.onCopyCode(c)} title="Copiar o código" aria-label={`Copiar o código ${c.code}`} className="vzi-chip" data-tone={off ? undefined : "violet"}>
                      <span className="truncate">{c.code}</span><Copy aria-hidden />
                    </button>
                    <span className="mt-1.5 block truncate text-[12.5px] text-muted-foreground">{p.productName(c.product_id)}{c.apply_to_bumps ? " e order bumps" : ""}</span>
                    {c.admin_hold_at && (
                      <span className="mt-1.5 block text-[12.5px] font-medium text-destructive">
                        A equipe pausou este cupom{c.admin_hold_reason ? `: ${c.admin_hold_reason}` : ""}. Fale com o suporte para liberar.
                      </span>
                    )}
                  </div>

                  <div className="col-start-2 row-start-1 justify-self-end lg:col-start-6"><RowMenu c={c} st={st} hasLink={hasLink} {...p} /></div>

                  <div className="min-w-0 lg:col-start-2 lg:row-start-1">
                    <span className="vzi-cell-k">Desconto</span>
                    <span className="vzi-num text-[18px] font-semibold leading-none tracking-[-0.02em] text-foreground">{discountLabel(c)}</span>
                    <span className="mt-1 block text-[11.5px] text-muted-foreground">{c.discount_type === "percentage" ? "do preço" : "valor fixo"}</span>
                  </div>

                  <div className="min-w-0 lg:col-start-3 lg:row-start-1">
                    <span className="vzi-cell-k">Resgates</span>
                    <span className="vzi-num text-[13.5px] font-semibold text-foreground">
                      {c.current_uses.toLocaleString("pt-BR")}
                      <span className="font-normal text-muted-foreground">{c.max_uses ? ` de ${c.max_uses.toLocaleString("pt-BR")}` : c.current_uses === 1 ? " resgate" : " resgates"}</span>
                    </span>
                    {c.max_uses ? (
                      <span className="vzi-usage block" data-tone={st === "exhausted" || pct >= 80 ? "warn" : undefined} role="img" aria-label={`${Math.round(pct)}% do limite usado`}><i style={{ width: `${pct}%` }} /></span>
                    ) : null}
                    <span className="vzi-num mt-1 block text-[11.5px] text-muted-foreground">
                      {Number(c.total_discount_amount) > 0 ? `${formatCurrency(Number(c.total_discount_amount))} em descontos` : "Sem descontos ainda"}
                    </span>
                  </div>

                  <div className="min-w-0 lg:col-start-4 lg:row-start-1">
                    <span className="vzi-cell-k">Validade</span>
                    <span className={cn("vzi-num block text-[13px]", ex.past ? "text-destructive" : "text-foreground")}>{ex.text}</span>
                    {ex.sub && <span className={cn("block text-[11.5px]", ex.soon ? "font-medium text-warning" : ex.past ? "text-destructive/80" : "text-muted-foreground")}>{ex.sub}</span>}
                  </div>

                  <div className="col-span-2 lg:col-span-1 lg:col-start-5 lg:row-start-1">
                    <Badge tone={st === "active" ? "ok" : toneOf(meta.tone)}>{meta.label}</Badge>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </>
    );
  };

  return (
    <section className="vzi-panel" aria-label="Cupons">
      {p.toolbar && <div className="vzi-toolbar">{p.toolbar}</div>}
      {body()}
    </section>
  );
}

function RowMenu({ c, st, hasLink, busyId, onEdit, onDuplicate, onToggle, onDelete, onCopyCode, onCopyLink }: { c: Coupon; st: ReturnType<typeof couponState>; hasLink: boolean } & CouponsLedgerProps) {
  const paused = !c.is_active;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="vzi-btn" data-v="quiet" data-icon aria-label={`Ações do cupom ${c.code}`} disabled={busyId === c.id}>
          <MoreHorizontal />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" collisionPadding={16} className={cn(sellerMenuContent, "w-72")}>
        <SellerMenuItem icon={Pencil} label="Editar cupom" onSelect={() => onEdit(c)} />
        <SellerMenuItem icon={Copy} label="Copiar o código" onSelect={() => onCopyCode(c)} />
        {hasLink && <SellerMenuItem icon={Link2} label="Copiar link com desconto" onSelect={() => onCopyLink(c)} />}
        <SellerMenuItem icon={Plus} label="Duplicar" onSelect={() => onDuplicate(c)} />
        {st !== "expired" && st !== "exhausted" && st !== "held" && (
          <SellerMenuItem icon={paused ? Play : Pause} label={paused ? "Reativar" : "Pausar"} onSelect={() => onToggle(c)} />
        )}
        <DropdownMenuSeparator className="my-1.5" />
        <SellerMenuItem icon={Trash2} label="Excluir" destructive onSelect={() => onDelete(c)} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
