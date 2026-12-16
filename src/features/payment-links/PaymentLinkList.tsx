import { Archive, Check, Copy, ExternalLink, Link2, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { SellerMenuItem, sellerMenuContent } from "@/components/seller-ui/menu";
import { VzvEmpty, VzvMethod, VzvSkeletonRows, VzvStatus } from "@/components/vendas-ui";
import type { TxTone } from "@/components/seller-ui/txMeta";
import type { PaymentLink } from "./types";

interface PaymentLinkListProps {
  links: PaymentLink[];
  loading: boolean;
  /** O vendedor já criou algum link? Define se o vazio é "comece aqui" ou "nada nesse filtro". */
  hasAny: boolean;
  copiedId: string | null;
  onCopy: (link: PaymentLink) => void;
  onEdit: (link: PaymentLink) => void;
  onToggle: (link: PaymentLink) => void;
  onRemove: (link: PaymentLink) => void;
  onCreate: () => void;
  onClearFilters: () => void;
}

export function linkStatus(link: PaymentLink, now = Date.now()): { label: string; tone: TxTone } {
  if (link.archived_at) return { label: "Arquivado", tone: "idle" };
  if (link.admin_status === "blocked") return { label: "Bloqueado", tone: "alert" };
  if (link.admin_status === "review") return { label: "Em revisão", tone: "wait" };
  if (link.expires_at && new Date(link.expires_at).getTime() <= now) return { label: "Expirado", tone: "wait" };
  if (link.max_uses && link.current_uses >= link.max_uses) return { label: "Esgotado", tone: "wait" };
  if (!link.is_active) return { label: "Pausado", tone: "idle" };
  return { label: "Ativo", tone: "ok" };
}

/** De cada 100 cliques, quantos pagaram. Sem clique não há conta; nunca passa de 100 (pagamento sem clique contado). */
export function linkConversion(link: Pick<PaymentLink, "clicks" | "current_uses">): number | null {
  if (!link.clicks || link.clicks <= 0) return null;
  return Math.min(100, (link.current_uses / link.clicks) * 100);
}

/** "Expira em 9 dias", "Expira amanhã", "Expira hoje"; nada para link sem validade ou já vencido. */
export function expiryNote(link: Pick<PaymentLink, "expires_at">, now = Date.now()): string | null {
  if (!link.expires_at) return null;
  const left = new Date(link.expires_at).getTime() - now;
  if (!(left > 0)) return null;
  const days = Math.floor(left / 864e5);
  return days === 0 ? "Expira hoje" : days === 1 ? "Expira amanhã" : `Expira em ${days} dias`;
}

const pctText = (v: number) => `${v.toFixed(1).replace(".", ",").replace(",0", "")}%`;
const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function PaymentLinkList({ links, loading, hasAny, copiedId, onCopy, onEdit, onToggle, onRemove, onCreate, onClearFilters }: PaymentLinkListProps) {
  if (loading && links.length === 0) return <VzvSkeletonRows rows={4} height={64} />;

  if (links.length === 0) {
    return hasAny ? (
      <VzvEmpty icon={<Link2 />} title="Nenhum link encontrado" text="Troque o filtro ou o termo da busca para ver outros links." action={<button type="button" className="vzv-btn" onClick={onClearFilters}>Limpar filtros</button>} />
    ) : (
      <VzvEmpty icon={<Link2 />} title="Cobre sem precisar de loja" text="Crie um link com valor e descrição, envie por WhatsApp ou redes sociais e receba por Pix ou cartão." action={<button type="button" className="vzv-btn vzv-btn--primary" onClick={onCreate}>Criar o primeiro link</button>} />
    );
  }

  return (
    <ul className="vzv-links" aria-busy={loading} style={loading ? { opacity: 0.6 } : undefined}>
      {links.map((link) => {
        const status = linkStatus(link);
        const archived = Boolean(link.archived_at);
        const locked = link.admin_status === "blocked" || archived;
        const conv = linkConversion(link);
        const expiry = status.label === "Ativo" ? expiryNote(link) : null;
        const copied = copiedId === link.id;
        const archive = link.current_uses > 0;
        const revenue = Number(link.total_revenue);
        return (
          <li key={link.id} className="vzv-link">
            <div className="vzv-link-main">
              <span className="vzv-thumb">{link.cover_url ? <img src={link.cover_url} alt="" /> : <Link2 />}</span>
              <div className="min-w-0 flex-1">
                <div className="vzv-link-title">
                  <h3>{link.title}</h3>
                  <VzvStatus label={status.label} tone={status.tone} />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
                  <span className="font-semibold tabular-nums text-foreground">{brl(Number(link.amount))}</span>
                  {link.accept_pix && <VzvMethod method="pix" />}
                  {link.accept_card && <VzvMethod method="card" />}
                  {link.accept_boleto && <VzvMethod method="boleto" />}
                </div>
                <button type="button" onClick={() => onCopy(link)} className="vzv-link-chip" data-done={copied || undefined} aria-label={copied ? `Link de ${link.title} copiado` : `Copiar o link de ${link.title}`}>
                  {copied ? <Check /> : <Copy />}
                  <span>{copied ? "Copiado" : `/pl/${link.slug}`}</span>
                </button>
                {expiry && <p className="vzv-link-warn">{expiry}</p>}
              </div>
            </div>

            <div className="vzv-link-stats">
              <div>
                <span className="vzv-stat-k">Cliques</span>
                <span className="vzv-stat-v">{link.clicks.toLocaleString("pt-BR")}</span>
              </div>
              <div>
                <span className="vzv-stat-k">Pagos</span>
                <span className="vzv-stat-v">
                  {link.current_uses.toLocaleString("pt-BR")}
                  {link.max_uses ? <small> de {link.max_uses.toLocaleString("pt-BR")}</small> : null}
                  {conv !== null && <small> ({pctText(conv)})</small>}
                </span>
                <span className="vzv-funnel" aria-hidden>{conv !== null && conv > 0 && <span style={{ width: `${Math.max(2, conv)}%` }} />}</span>
              </div>
              <div>
                <span className="vzv-stat-k">Receita</span>
                <span className="vzv-stat-v" style={revenue > 0 ? undefined : { color: "hsl(var(--muted-foreground))", fontWeight: 500 }}>{brl(revenue)}</span>
              </div>
            </div>

            <div className="vzv-link-actions">
              <Switch checked={link.is_active} disabled={locked} onCheckedChange={() => onToggle(link)} aria-label={link.is_active ? `Pausar ${link.title}` : `Ativar ${link.title}`} />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" aria-label={`Mais ações de ${link.title}`} className="vzv-icon-btn"><MoreHorizontal /></button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" collisionPadding={16} className={sellerMenuContent}>
                  <SellerMenuItem icon={ExternalLink} label="Abrir a página" onSelect={() => window.open(`/pl/${link.slug}`, "_blank", "noopener,noreferrer")} />
                  <SellerMenuItem icon={Pencil} label="Editar" disabled={archived} onSelect={() => onEdit(link)} />
                  {!archived && (
                    <>
                      <DropdownMenuSeparator className="my-1.5" />
                      <SellerMenuItem icon={archive ? Archive : Trash2} label={archive ? "Arquivar" : "Remover"} destructive onSelect={() => onRemove(link)} />
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {link.admin_status === "blocked" && link.admin_block_reason && (
              <p role="status" className="vzv-link-block">Bloqueado pela equipe. Motivo: {link.admin_block_reason}</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
