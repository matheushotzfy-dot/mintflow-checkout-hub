import { Link } from "react-router-dom";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { Money } from "./Money";

export interface HeroBalanceProps {
  available: number;
  pending: number;
  disputed: number;
  /** Variação do faturamento aprovado contra o período anterior, em %. */
  trend?: number;
  hidden: boolean;
  onTogglePrivacy: () => void;
}

/**
 * Faixa do saldo: sóbria, três números lado a lado com fio entre eles (disponível, a liberar, em disputa).
 * Os botões de cobrar e sacar ficam no cabeçalho da página.
 */
export function HeroBalance(p: HeroBalanceProps) {
  return (
    <section className="vzs-h-panel" aria-label="Saldo">
      <header className="vzs-h-head">
        <h2 className="vzs-h-h2">Saldo</h2>
        <div className="flex items-center gap-1">
          <button type="button" onClick={p.onTogglePrivacy} aria-label={p.hidden ? "Mostrar valores" : "Ocultar valores"} aria-pressed={p.hidden} className="vzs-icon-btn !h-8 !w-8">
            {p.hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
          <Link to="/financeiro/saques" className="vzs-h-link">Saldo e saques<ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>
      </header>
      <dl className="vzs-h-money">
        <div className="vzs-h-money-cell">
          <dt className="vzs-stat-label" data-featured>Disponível para saque</dt>
          <dd>
            <Money value={Math.max(p.available, 0)} hidden={p.hidden} className="vzs-h-big" centsClassName="text-muted-foreground opacity-100" />
            {p.trend !== undefined && (
              <span className="mt-3 flex flex-wrap items-center gap-2 text-[12.5px] text-muted-foreground">
                <span className="vzs-h-trend" data-up={p.trend > 0 || undefined} data-down={p.trend < 0 || undefined}>{p.trend > 0 ? "+" : p.trend < 0 ? "−" : ""}{Math.abs(p.trend)}%</span>
                faturamento aprovado contra o período anterior
              </span>
            )}
          </dd>
        </div>
        <div className="vzs-h-money-cell">
          <dt className="vzs-stat-label">A liberar</dt>
          <dd>
            <Money value={p.pending} hidden={p.hidden} className="vzs-h-mid" centsClassName="text-muted-foreground opacity-100" />
            <span className="vzs-stat-sub">Vendas pagas que ainda não caíram no saldo</span>
          </dd>
        </div>
        <div className="vzs-h-money-cell">
          <dt className="vzs-stat-label">Em disputa</dt>
          <dd>
            <Money value={p.disputed} hidden={p.hidden} className="vzs-h-mid" centsClassName="text-muted-foreground opacity-100" />
            <span className="vzs-stat-sub">{p.disputed > 0 ? "Separado até a disputa terminar" : "Nenhum valor contestado"}</span>
          </dd>
        </div>
      </dl>
    </section>
  );
}
