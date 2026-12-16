import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import "@/styles/vz-shell.css";

export interface StatCell {
  label: string;
  value: ReactNode;
  /** Linha de apoio abaixo do número. */
  sub?: ReactNode;
  /** Marca a métrica principal da tela (quadradinho violeta ao lado do rótulo). */
  featured?: boolean;
  /** Barra fina de 0 a 100, para taxas. */
  meter?: number;
  loading?: boolean;
}

/** Faixa única de indicadores: um painel dividido por fios, no lugar de quatro cartões iguais. */
export function StatBand({ cells, label }: { cells: StatCell[]; label: string }) {
  const odd = cells.length % 2 === 1;
  return (
    <section aria-label={label}>
      <dl className="vzs-stats" data-n={cells.length} data-odd={odd || undefined} style={{ "--n": cells.length } as CSSProperties}>
        {cells.map((c) => (
          <div key={c.label} className="vzs-stat">
            <dt className="vzs-stat-label" data-featured={c.featured || undefined}>{c.label}</dt>
            <dd>
              {c.loading ? (
                <span className="vp-skel mt-2.5 block h-7 w-32" />
              ) : (
                <span className={cn("vzs-stat-value vp-num truncate")}>{c.value}</span>
              )}
              {c.sub && <span className="vzs-stat-sub">{c.sub}</span>}
              {c.meter !== undefined && (
                <span className="vzs-meter" aria-hidden>
                  <span style={{ width: `${Math.min(Math.max(c.meter, 0), 100)}%` }} />
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
