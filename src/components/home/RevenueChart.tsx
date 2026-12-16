import { Suspense, lazy, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

// O pacote do gráfico começa a baixar junto com a tela (sem segurar o primeiro desenho dela).
const loadPlot = () => import("./RevenuePlot");
if (typeof window !== "undefined") void loadPlot().catch(() => undefined);
const RevenuePlot = lazy(loadPlot);

export interface SalesPoint { key: number; label: string; full: string; revenue: number; orders: number }
export type ChartBucket = "hour" | "day" | "month";

export interface RevenueChartProps {
  data: SalesPoint[];
  bucket: ChartBucket;
  hidden: boolean;
  loading: boolean;
  /** Chip de período (abre o seletor de datas). */
  action: ReactNode;
}

const PER: Record<ChartBucket, string> = { hour: "por hora", day: "por dia", month: "por mês" };

/**
 * Volume aprovado: título, apoio, período e uma única área. Os valores aparecem só no balão
 * (decisão de produto: gráfico limpo, sem totais).
 */
export function RevenueChart(p: RevenueChartProps) {
  const reduced = usePrefersReducedMotion();
  const empty = !p.loading && p.data.every((d) => d.revenue === 0);
  const peakIdx = empty ? -1 : p.data.reduce((best, d, i) => (d.revenue > (p.data[best]?.revenue ?? 0) ? i : best), 0);
  const peak = peakIdx >= 0 ? p.data[peakIdx] : null;
  const flipLeft = peakIdx > p.data.length * 0.78;

  return (
    <section className="vzs-h-panel" aria-label="Faturamento aprovado">
      <header className="vzs-h-head">
        <div className="min-w-0">
          <h2 className="vzs-h-h2">Faturamento aprovado</h2>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">Vendas pagas {PER[p.bucket]}</p>
        </div>
        {p.action}
      </header>

      <div className="relative h-[260px] flex-1 px-2 pb-3 pt-2 sm:h-[300px] lg:h-auto lg:min-h-[300px]">
        {p.loading ? <div className="vp-skel m-3 h-[calc(100%-24px)]" /> : (
          <Suspense fallback={<div className="vp-skel m-3 h-[calc(100%-24px)]" />}>
            <RevenuePlot data={p.data} hidden={p.hidden} empty={empty} reduced={reduced} peak={peak} flipLeft={flipLeft} />
          </Suspense>
        )}

        {empty && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center pb-6">
            <div className="rounded-[10px] border border-border bg-card px-4 py-3 text-center">
              <p className="text-[13.5px] font-medium text-foreground">Nenhuma venda aprovada neste período</p>
              <p className="mt-0.5 text-[12.5px] text-muted-foreground">Quando você vender, a curva aparece aqui.</p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
