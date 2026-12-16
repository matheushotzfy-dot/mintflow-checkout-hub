/**
 * Peças de apresentação da frente "Vendas e produtos" da VetzPay (prefixo `vzv-`, estilo em `src/styles/vz-vendas.css`).
 * Só visual: nenhuma regra de negócio mora aqui. Vendas, Links, Disputas, Produtos e Checkouts montam as telas com elas.
 */
import "@/styles/vz-vendas.css";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { TxTone } from "@/components/seller-ui/txMeta";
import { isPixMethod } from "@/components/seller-ui/txMeta";

/* ─── Cabeçalho de página ─────────────────────────────────────────── */

export function VzvHead({ trail, title, sub, actions, className }: { trail: string; title: ReactNode; sub?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <header className={cn("vzv-head", className)}>
      <div className="vzv-head-text">
        <p className="vzv-trail">{trail}</p>
        <h1 className="vzv-title">{title}</h1>
        {sub && <p className="vzv-sub">{sub}</p>}
      </div>
      {actions && <div className="vzv-head-actions">{actions}</div>}
    </header>
  );
}

/* ─── Faixa de números (sem caixa: fios em cima e embaixo) ───────── */

export interface VzvFigure { label: string; value: ReactNode; note?: ReactNode; loading?: boolean; lead?: boolean; meter?: number }

export function VzvFigures({ label, items, className }: { label: string; items: VzvFigure[]; className?: string }) {
  return (
    <section aria-label={label} className={cn("vzv-figures", className)} style={{ ["--vzv-cols" as string]: items.length }}>
      {items.map((f) => (
        <div key={f.label} className={cn("vzv-fig", f.lead && "vzv-fig--lead")}>
          <p className="vzv-fig-label">{f.label}</p>
          {f.loading ? <span className="vzv-skel vzv-fig-skel" /> : <p className="vzv-fig-value">{f.value}</p>}
          {f.meter !== undefined && !f.loading && (
            <span className="vzv-meter" aria-hidden><span style={{ width: `${Math.max(0, Math.min(100, f.meter))}%` }} /></span>
          )}
          {f.note && !f.loading && <p className="vzv-fig-note">{f.note}</p>}
        </div>
      ))}
    </section>
  );
}

/* ─── Abas de filtro (sublinhado) ───────────────────────────────── */

export interface VzvTabOption<T extends string> { value: T; label: string; count?: number }

export function VzvTabs<T extends string>({ label, value, options, onChange, className }: { label: string; value: T; options: VzvTabOption<T>[]; onChange: (v: T) => void; className?: string }) {
  return (
    <div role="group" aria-label={label} className={cn("vzv-tabs", className)}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)} className="vzv-tab">
          {o.label}
          {o.count !== undefined && <span className="vzv-tab-count">{o.count.toLocaleString("pt-BR")}</span>}
        </button>
      ))}
    </div>
  );
}

/* ─── Busca ──────────────────────────────────────────────────────── */

export function VzvSearch({ label, value, onChange, placeholder, className, hint }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; className?: string; hint?: string }) {
  return (
    <label className={cn("vzv-search", className)}>
      <Search aria-hidden className="vzv-search-icon" />
      <input type="search" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete="off" spellCheck={false} />
      {value ? (
        <button type="button" className="vzv-search-clear" aria-label="Limpar busca" onClick={() => onChange("")}><X className="h-3.5 w-3.5" /></button>
      ) : hint ? <kbd className="vzv-kbd" aria-hidden>{hint}</kbd> : null}
    </label>
  );
}

/* ─── Situação, forma de pagamento e ID ─────────────────────────── */

export function VzvStatus({ label, tone, className }: { label: string; tone: TxTone; className?: string }) {
  return <span className={cn("vzv-status", className)} data-tone={tone}><i aria-hidden />{label}</span>;
}

export function methodName(method: string | null | undefined): string {
  const m = (method || "").toLowerCase();
  if (isPixMethod(m)) return "Pix";
  if (m === "credit_card" || m === "card" || m.includes("cart")) return "Cartão";
  if (m === "boleto") return "Boleto";
  return method || "—";
}

/** Forma de pagamento em etiqueta curta; Pix ganha o ciano da marca. */
export function VzvMethod({ method, className }: { method: string | null | undefined; className?: string }) {
  const name = methodName(method);
  return <span className={cn("vzv-method", className)} data-pix={name === "Pix" ? "" : undefined}>{name}</span>;
}

/** Os primeiros 8 caracteres do ID (a busca da lista aceita esse começo). */
export const shortId = (id: string) => id.replace(/-/g, "").slice(0, 8);

/* ─── Painel, vazio, carregando e paginação ─────────────────────── */

export function VzvPanel({ children, className, label, as: Tag = "section" }: { children: ReactNode; className?: string; label?: string; as?: "section" | "div" }) {
  return <Tag aria-label={label} className={cn("vzv-panel", className)}>{children}</Tag>;
}

export function VzvEmpty({ icon, title, text, action, tone }: { icon?: ReactNode; title: string; text?: ReactNode; action?: ReactNode; tone?: "danger" }) {
  return (
    <div className="vzv-empty" data-tone={tone}>
      {icon && <span className="vzv-empty-icon" aria-hidden>{icon}</span>}
      <p className="vzv-empty-title">{title}</p>
      {text && <p className="vzv-empty-text">{text}</p>}
      {action && <div className="vzv-empty-action">{action}</div>}
    </div>
  );
}

export function VzvSkeletonRows({ rows = 6, height = 52 }: { rows?: number; height?: number }) {
  return (
    <div className="vzv-skel-rows" aria-hidden>
      {Array.from({ length: rows }, (_, i) => <span key={i} className="vzv-skel" style={{ height }} />)}
    </div>
  );
}

/** Paginação: "1–25 de 312" em mono e setas. */
export function VzvPager({ page, pageSize, total, onPage, loading }: { page: number; pageSize: number; total: number; onPage: (p: number) => void; loading?: boolean }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pages);
  if (total <= 0) return null;
  const from = (current - 1) * pageSize + 1;
  const to = Math.min(current * pageSize, total);
  return (
    <nav aria-label="Paginação" className={cn("vzv-pager", loading && "is-loading")}>
      <p className="vzv-pager-range">
        <b>{from.toLocaleString("pt-BR")}–{to.toLocaleString("pt-BR")}</b> de {total.toLocaleString("pt-BR")}
      </p>
      {pages > 1 && (
        <div className="vzv-pager-steps">
          <span className="vzv-pager-page">Página {current} de {pages}</span>
          <button type="button" className="vzv-icon-btn" onClick={() => onPage(current - 1)} disabled={current === 1} aria-label="Página anterior"><ChevronLeft className="h-4 w-4" /></button>
          <button type="button" className="vzv-icon-btn" onClick={() => onPage(current + 1)} disabled={current === pages} aria-label="Próxima página"><ChevronRight className="h-4 w-4" /></button>
        </div>
      )}
    </nav>
  );
}

/** Aviso em linha (erro de carga, informação). */
export function VzvNote({ tone = "info", children, action }: { tone?: "info" | "warn" | "danger"; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="vzv-note" data-tone={tone} role={tone === "danger" ? "alert" : undefined}>
      <div className="vzv-note-text">{children}</div>
      {action}
    </div>
  );
}

/* ─── Diálogo da frente: cabeçalho e rodapé (use com `DialogContent className="vzv-dlg"`) ─── */

export function VzvDialogHead({ title, sub }: { title: ReactNode; sub?: ReactNode }) {
  return (
    <div className="vzv-dlg-head">
      <DialogTitle className="vzv-dlg-title">{title}</DialogTitle>
      <DialogDescription className="vzv-dlg-sub">{sub}</DialogDescription>
    </div>
  );
}

export function VzvDialogFoot({ lead, children }: { lead?: ReactNode; children: ReactNode }) {
  return (
    <div className="vzv-dlg-foot">
      {lead && <div className="vzv-dlg-foot-lead">{lead}</div>}
      <div className="vzv-dlg-foot-actions">{children}</div>
    </div>
  );
}
