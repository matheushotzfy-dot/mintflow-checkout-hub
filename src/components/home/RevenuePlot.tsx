import { Area, AreaChart, CartesianGrid, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { SalesPoint } from "./RevenueChart";

/**
 * O desenho do gráfico. Fica num arquivo próprio porque a biblioteca de gráficos pesa mais que o resto da
 * tela inicial inteira: o painel abre na hora e a curva entra quando o pacote chega (`RevenueChart` carrega
 * este arquivo sob demanda).
 */
export interface RevenuePlotProps {
  data: SalesPoint[];
  hidden: boolean;
  empty: boolean;
  reduced: boolean;
  peak: SalesPoint | null;
  flipLeft: boolean;
}

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const compact = (v: number) => (v >= 1000 ? `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : String(Math.round(v)));
const INK = "hsl(var(--muted-foreground))";
const MONO = "Geist Mono, ui-monospace, monospace";

export default function RevenuePlot(p: RevenuePlotProps) {
  const { empty, reduced, peak, flipLeft } = p;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={p.data} margin={{ top: 40, right: 16, left: 6, bottom: 0 }}>
        <defs>
          <linearGradient id="vpAreaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.16} />
            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={28} tick={{ fontSize: 11, fill: INK, fontFamily: MONO }} dy={10} />
        <YAxis
          tickLine={false} axisLine={false} width={56} allowDecimals={false}
          domain={empty ? [0, 100] : [0, "auto"]} tickCount={5}
          tick={{ fontSize: 11, fill: INK, fontFamily: MONO }} tickFormatter={(v: number) => (p.hidden ? "•" : compact(v))}
        />
        {/* Sem venda no período não há o que detalhar: o balão de "R$ 0,00" só brigava com o aviso do meio. */}
        {!empty && <Tooltip cursor={{ stroke: "hsl(var(--foreground) / .25)", strokeWidth: 1 }} content={<Tip hidden={p.hidden} />} />}
        <Area
          type="monotone" dataKey="revenue" stroke={empty ? "hsl(var(--primary) / .4)" : "hsl(var(--primary))"} strokeWidth={empty ? 1.5 : 2} fill="url(#vpAreaFill)"
          isAnimationActive={!reduced} animationDuration={500} animationEasing="ease-out"
          dot={false} activeDot={empty ? false : { r: 4, fill: "hsl(var(--primary))", stroke: "hsl(var(--card))", strokeWidth: 2 }}
        />
        {peak && (
          <ReferenceDot
            x={peak.label} y={peak.revenue} ifOverflow="extendDomain"
            shape={(s: { cx?: number; cy?: number }) => <PeakMark cx={s.cx ?? 0} cy={s.cy ?? 0} text={p.hidden ? "Pico" : brl(peak.revenue)} flip={flipLeft} />}
          />
        )}
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Marca do melhor ponto do período: ponto com aro e o valor numa etiqueta reta. */
function PeakMark({ cx, cy, text, flip }: { cx: number; cy: number; text: string; flip: boolean }) {
  const w = Math.max(60, text.length * 7.2 + 18);
  const x = flip ? cx - w + 10 : cx - 10;
  return (
    <g pointerEvents="none">
      <rect x={x} y={cy - 34} width={w} height={22} rx={6} fill="hsl(var(--card))" stroke="hsl(var(--border))" />
      <text x={x + w / 2} y={cy - 19} textAnchor="middle" fontSize={11} fontWeight={500} fontFamily={MONO} fill="hsl(var(--foreground))">{text}</text>
      <circle cx={cx} cy={cy} r={4} fill="hsl(var(--primary))" stroke="hsl(var(--card))" strokeWidth={2} />
    </g>
  );
}

function Tip({ active, payload, hidden }: { active?: boolean; payload?: Array<{ payload: SalesPoint }>; hidden: boolean }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-[10px] border border-border bg-popover px-3 py-2.5 text-popover-foreground">
      <p className="text-[11.5px] font-medium text-muted-foreground first-letter:uppercase">{d.full}</p>
      <p className="mt-1 text-[15px] font-semibold tracking-[-0.02em] vp-num">{hidden ? "R$ ••••" : brl(d.revenue)}</p>
      <p className="text-[12px] text-muted-foreground">{d.orders} {d.orders === 1 ? "pedido pago" : "pedidos pagos"}</p>
    </div>
  );
}
