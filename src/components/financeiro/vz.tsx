import type { ReactNode } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Eye, EyeOff, Info, Search } from "lucide-react";
import "@/styles/vz-financeiro.css";

/**
 * Peças do Financeiro da VetzPay (prefixo `vzf-`, estilo em `src/styles/vz-financeiro.css`).
 * Só apresentação: quem usa decide dados e regras.
 */

export function FinPage({ children, label }: { children: ReactNode; label?: string }) {
  return <div className="vzf" aria-label={label}>{children}</div>;
}

export function FinHead({ crumb, title, sub, actions }: { crumb: string; title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="vzf-head">
      <div className="vzf-head-text">
        <p className="vzf-crumb"><i aria-hidden />{crumb}</p>
        <h1 className="vzf-title">{title}</h1>
        {sub && <p className="vzf-sub">{sub}</p>}
      </div>
      {actions && <div className="vzf-actions">{actions}</div>}
    </header>
  );
}

const brl = (v: number) => Math.abs(Number.isFinite(v) ? v : 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "R$ 1.234,56" com espaço comum (fica igual ao que a pessoa lê e ao que os testes procuram). */
export const fmtBRL = (v: number) => `${v < 0 ? "−" : ""}R$ ${brl(v)}`;

/** Valor grande: "R$" e centavos menores. Com `hidden`, só pontos (Ocultar valores). */
export function BigMoney({ value, hidden, className }: { value: number; hidden?: boolean; className?: string }) {
  if (hidden) return <span className={className}><span className="vzf-cur">R$</span>••••••</span>;
  const [int, cents] = brl(value).split(",");
  return (
    <span className={className}>
      <span className="vzf-cur">R$</span>{value < 0 ? "−" : ""}{int}<span className="vzf-cents">,{cents}</span>
    </span>
  );
}

/** Valor em linha, respeitando "Ocultar valores". */
export const shown = (v: number, hidden?: boolean) => (hidden ? "R$ ••••" : fmtBRL(v));

export function EyeToggle({ hidden, onToggle }: { hidden: boolean; onToggle: () => void }) {
  return (
    <button type="button" className="vzf-btn" data-icon="" onClick={onToggle} aria-label={hidden ? "Mostrar valores" : "Ocultar valores"} aria-pressed={hidden} title={hidden ? "Mostrar valores" : "Ocultar valores"}>
      {hidden ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
    </button>
  );
}

export type FinTone = "ok" | "wait" | "alert" | "idle" | "pix" | "brand";
export function FinStatus({ tone, children }: { tone: FinTone; children: ReactNode }) {
  return <span className="vzf-status" data-tone={tone}><i aria-hidden />{children}</span>;
}

export function FinNote({ tone, title, children, action, icon }: { tone?: "warn" | "error"; title: ReactNode; children?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="vzf-note" data-tone={tone} role={tone === "error" ? "alert" : "status"}>
      {icon ?? (tone ? <AlertTriangle aria-hidden /> : <Info aria-hidden />)}
      <div className="vzf-note-body">
        <strong>{title}</strong>
        {children && <p>{children}</p>}
      </div>
      {action}
    </div>
  );
}

export function FinSearch({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="vzf-search">
      <span className="vzf-sr">{label}</span>
      <Search aria-hidden />
      <input className="vzf-input" type="search" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function FinSeg<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[] }) {
  return (
    <div className="vzf-seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" className="vzf-seg-item" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}{o.count !== undefined && <span className="vzf-count">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function FinPager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav className="vzf-pager" aria-label="Paginação">
      <span className="vzf-num">{from}–{to} de {total}</span>
      <div>
        <button type="button" className="vzf-btn" data-icon="" data-size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Página anterior"><ChevronLeft aria-hidden /></button>
        <button type="button" className="vzf-btn" data-icon="" data-size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Próxima página"><ChevronRight aria-hidden /></button>
      </div>
    </nav>
  );
}

export function FinEmpty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="vzf-empty">
      {icon && <span className="vzf-empty-mark" aria-hidden>{icon}</span>}
      <strong>{title}</strong>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function Skel({ w, h = 16 }: { w: number | string; h?: number }) {
  return <span className="vp-skel" style={{ display: "block", width: w, height: h }} />;
}
