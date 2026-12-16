import { Money } from "./Money";

export interface PerformanceProps {
  /** Taxa de aprovação geral, em %. */
  conversion: number;
  pixRate: number;
  cardRate: number;
  ticket: number;
  /** Pagamentos aprovados no período. */
  orders: number;
  /** Pagamentos tentados no período (aprovados ou não). */
  attempts: number;
  /** Houve tentativas de pagamento no período? Sem elas, a taxa não significa nada. */
  hasData: boolean;
  hidden: boolean;
  loading: boolean;
}

const clamp = (v: number) => Math.min(Math.max(v, 0), 100);

/** Qualidade da cobrança no período: aprovação geral, Pix e cartão em barras finas, e os números que a explicam. */
export function Performance(p: PerformanceProps) {
  const pct = clamp(p.conversion);
  return (
    <section className="vzs-h-panel" aria-label="Aprovação de pagamentos">
      <header className="vzs-h-head">
        <h2 className="vzs-h-h2">Aprovação de pagamentos</h2>
        <span className="vzs-mono-label">no período</span>
      </header>

      <div className="vzs-h-body px-[18px] pb-2 pt-4 sm:px-5">
        {p.loading ? (
          <div className="space-y-4 pb-3"><div className="vp-skel h-8 w-24" /><div className="vp-skel h-16 w-full" /></div>
        ) : (
          <>
            <div className="vzs-h-rate" role="img" aria-label={p.hasData ? `Taxa de aprovação ${pct}%` : "Sem pagamentos no período"}>
              <span className="vzs-h-rate-num">{p.hasData ? `${pct}%` : "—"}</span>
              <span className="text-[12.5px] text-muted-foreground">aprovados sobre o total tentado</span>
            </div>
            <div className="mt-4 space-y-3">
              <Bar label="Pix" value={p.pixRate} on={p.hasData} pix />
              <Bar label="Cartão" value={p.cardRate} on={p.hasData} />
            </div>
            <dl className="vzs-h-dl vzs-h-push pt-4">
              <div><dt>Pagamentos tentados</dt><dd className="vp-num">{p.attempts}</dd></div>
              <div><dt>Pagamentos aprovados</dt><dd className="vp-num">{p.orders}</dd></div>
              <div><dt>Ticket médio</dt><dd><Money value={p.ticket} hidden={p.hidden} centsClassName="text-muted-foreground opacity-100" /></dd></div>
            </dl>
          </>
        )}
      </div>
    </section>
  );
}

function Bar({ label, value, on, pix }: { label: string; value: number; on: boolean; pix?: boolean }) {
  return (
    <div className="grid grid-cols-[56px_minmax(0,1fr)_44px] items-center gap-3">
      <span className="text-[13px] text-muted-foreground">{label}</span>
      <span className="vzs-meter !mt-0" aria-hidden>
        <span style={{ width: on ? `${clamp(value)}%` : "0%", background: pix ? "hsl(var(--vz-cyan))" : undefined }} />
      </span>
      <span className="text-right font-mono text-[12.5px] tabular-nums text-foreground">{on ? `${value}%` : "—"}</span>
    </div>
  );
}
