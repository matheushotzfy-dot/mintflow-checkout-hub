import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import "@/styles/vz-shell.css";

/** Paginação enxuta: resumo à esquerda, páginas à direita. */
export function Pager({ page, pageSize, total, onPage, loading }: { page: number; pageSize: number; total: number; onPage: (p: number) => void; loading?: boolean }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pages);
  if (total <= 0) return null;
  const from = (current - 1) * pageSize + 1;
  const to = Math.min(current * pageSize, total);
  const start = Math.max(1, Math.min(current - 2, pages - 4));
  const numbers = Array.from({ length: Math.min(5, pages) }, (_, i) => start + i);
  return (
    <nav aria-label="Paginação" className="flex flex-col items-center justify-between gap-3 border-t border-border px-5 py-3 sm:flex-row">
      <p className="text-[12.5px] text-muted-foreground tabular-nums">Mostrando {from.toLocaleString("pt-BR")} a {to.toLocaleString("pt-BR")} de {total.toLocaleString("pt-BR")}</p>
      {pages > 1 && <div className={cn("flex items-center gap-0.5", loading && "opacity-60")}>
        <button type="button" onClick={() => onPage(current - 1)} disabled={current === 1} aria-label="Página anterior" className="vzs-page"><ChevronLeft className="h-4 w-4" /></button>
        {numbers.map((n) => (
          <button key={n} type="button" onClick={() => onPage(n)} aria-current={n === current ? "page" : undefined} className="vzs-page">{n}</button>
        ))}
        <button type="button" onClick={() => onPage(current + 1)} disabled={current === pages} aria-label="Próxima página" className="vzs-page"><ChevronRight className="h-4 w-4" /></button>
      </div>}
    </nav>
  );
}
