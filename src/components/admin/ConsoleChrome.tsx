import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { CoinPagLogo } from "@/components/CoinPagLogo";
import { cn } from "@/lib/utils";

/**
 * Peças da casca do console (painel admin, painel da equipe e área do sócio). Só apresentação: quem decide o que
 * aparece e o que cada clique faz continua sendo cada painel. Estilo em `src/styles/vz-admin.css` (prefixo `vzad-`).
 */

/** Logo com o nome e a etiqueta da área ("admin", "equipe", "sócio"). */
export function ConsoleBrand({ tag, compact }: { tag?: string; compact?: boolean }) {
  return (
    <span className="vzad-brand">
      <CoinPagLogo size={compact ? 28 : 26} />
      {!compact && <span className="vzad-brand-name">CoinPag</span>}
      {!compact && tag && <span className="vzad-tag">{tag}</span>}
    </span>
  );
}

/** Botão quadrado de ícone do topo (atualizar, tema, avisos, sair, menu). */
export const ConsoleIconButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { framed?: boolean; badge?: ReactNode }>(
  function ConsoleIconButton({ className, framed, badge, children, ...props }, ref) {
    return (
      <button ref={ref} type="button" data-framed={framed ? "true" : undefined} className={cn("vzad-ib", className)} {...props}>
        {children}
        {badge != null && badge !== false && <span className="vzad-ib-badge">{badge}</span>}
      </button>
    );
  },
);

/** Uma linha da lista de telas. `count` aparece à direita (fila esperando decisão). */
export function ConsoleLink({ icon: Icon, label, active, count, countLabel, onClick }: {
  icon: LucideIcon;
  label: string;
  active: boolean;
  count?: number;
  countLabel?: string;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} aria-current={active ? "page" : undefined} className="vzad-link">
      <Icon strokeWidth={1.9} />
      <span className="vzad-link-label">{label}</span>
      {count != null && count > 0 && <span className="vzad-count" aria-label={countLabel}>{count > 99 ? "99+" : count}</span>}
    </button>
  );
}

/** Bloco do pé da lista: uma fila que espera decisão, com o número e o atalho. Sem cartão colorido. */
export function ConsoleQueue({ label, value, action, onClick }: { label: string; value: string; action: string; onClick: () => void }) {
  return (
    <div className="vzad-queue">
      <button type="button" onClick={onClick} className="vzad-queue-btn">
        <span className="vzad-queue-label">{label}</span>
        <span className="vzad-queue-value">{value}</span>
        <span className="vzad-queue-go">{action} <span aria-hidden>→</span></span>
      </button>
    </div>
  );
}

/** Quem está no painel: iniciais num círculo, papel e escopo. */
export function ConsoleMe({ title, subtitle }: { title: string; subtitle: string }) {
  const initials = title.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "CP";
  return (
    <div className="vzad-me">
      <span className="vzad-avatar" aria-hidden>{initials}</span>
      <span className="vzad-me-text"><b>{title}</b><small>{subtitle}</small></span>
    </div>
  );
}

/** Caminho do topo: "Seção / Tela". */
export function ConsoleCrumb({ section, page, as: Tag = "p" }: { section?: string; page: string; as?: "p" | "h2" }) {
  return (
    <Tag className="vzad-crumb">
      {section && <span className="vzad-crumb-section max-sm:hidden">{section}</span>}
      {section && <span className="vzad-crumb-sep max-sm:hidden" aria-hidden>/</span>}
      <span className="vzad-crumb-page">{page}</span>
    </Tag>
  );
}
