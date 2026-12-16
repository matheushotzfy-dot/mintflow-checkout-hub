import { Money } from "./Money";

export interface HourPoint { label: string; revenue: number; orders: number }

export interface TodayPulseProps {
  revenue: number;
  orders: number;
  /** 24 pontos, um por hora do dia. */
  hours: HourPoint[];
  /** Hora atual (0–23) em São Paulo: as seguintes ainda não aconteceram. */
  nowHour: number;
  hidden: boolean;
  loading: boolean;
  /** A consulta falhou e não há número antigo para mostrar no lugar. */
  error?: boolean;
  onRetry?: () => void;
  onCreateLink: () => void;
}

const AXIS = [0, 6, 12, 18, 23];

/** Vendas de hoje: valor, pedidos e uma barra por hora. Sem vendas, convida para a primeira cobrança. */
export function TodayPulse(p: TodayPulseProps) {
  const max = Math.max(...p.hours.map((h) => h.revenue), 0);
  const empty = !p.loading && !p.error && p.orders === 0;

  return (
    <section className="vzs-h-panel" aria-label="Vendas de hoje">
      <header className="vzs-h-head">
        <h2 className="vzs-h-h2">Vendas de hoje</h2>
        <span className="vzs-mono-label inline-flex items-center gap-2"><span className="vp-live" aria-hidden />ao vivo</span>
      </header>

      <div className="vzs-h-body px-[18px] pb-5 pt-4 sm:px-5">
        {p.loading ? (
          <div className="space-y-4"><div className="vp-skel h-8 w-36" /><div className="vp-skel h-[72px] w-full" /></div>
        ) : p.error ? (
          <div role="alert" className="flex flex-1 flex-col items-start justify-center gap-2.5 py-2">
            <p className="text-[14px] font-medium text-foreground">Não foi possível carregar as vendas de hoje.</p>
            <p className="text-[13px] text-muted-foreground">Seu saldo e o restante da página não foram afetados.</p>
            {p.onRetry && <button type="button" onClick={p.onRetry} className="vp-ghost !h-9 px-3.5 text-[13px]">Tentar de novo</button>}
          </div>
        ) : (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <Money value={p.revenue} hidden={p.hidden} className="text-[26px] font-semibold leading-none tracking-[-0.025em] text-foreground" centsClassName="text-muted-foreground opacity-100" />
              <span className="text-[12.5px] text-muted-foreground tabular-nums">
                {empty ? "Nenhuma venda paga até agora" : `${p.orders} ${p.orders === 1 ? "pedido pago" : "pedidos pagos"}`}
              </span>
            </div>

            <div className="vzs-h-push flex flex-1 flex-col pt-5">
              <div className="vzs-h-bars" role="img" aria-label={empty ? "Sem vendas hoje" : "Vendas por hora de hoje"}>
                {p.hours.map((h, i) => {
                  const pct = max > 0 && h.revenue > 0 ? Math.max(10, Math.round((h.revenue / max) * 100)) : 0;
                  return (
                    <span key={i} className="vzs-h-bar" data-future={i > p.nowHour || undefined} data-now={i === p.nowHour || undefined} title={p.hidden ? undefined : `${h.label}: ${h.orders} ${h.orders === 1 ? "pedido" : "pedidos"}`}>
                      {pct > 0 ? <i style={{ height: `${pct}%` }} /> : <b />}
                    </span>
                  );
                })}
              </div>
              <div className="relative mt-3 h-4" aria-hidden>
                {AXIS.map((h) => (
                  <span key={h} className="vzs-mono-label absolute -translate-x-1/2 tabular-nums" style={{ left: `${((h + 0.5) / 24) * 100}%` }}>{h}h</span>
                ))}
              </div>
              {empty && (
                <button type="button" onClick={p.onCreateLink} className="mt-3 text-[13px] font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                  Criar um link de pagamento
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
