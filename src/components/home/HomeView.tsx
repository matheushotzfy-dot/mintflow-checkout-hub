import type { ReactNode } from "react";
import { ArrowDownToLine, QrCode } from "lucide-react";
import { HeroBalance, type HeroBalanceProps } from "./HeroBalance";
import { TodayPulse, type TodayPulseProps } from "./TodayPulse";
import { PendingTasks, type PendingTask } from "./PendingTasks";
import { RevenueChart, type RevenueChartProps } from "./RevenueChart";
import { Performance, type PerformanceProps } from "./Performance";
import { Statement, type StatementProps } from "./Statement";
import { DevShortcuts } from "./DevShortcuts";
import { SP_TZ, saoPauloHour } from "./time";
import "@/styles/vz-shell.css";

const greeting = (h: number) => (h < 5 ? "Boa madrugada" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite");
const dateLine = (now = new Date()) => now.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: SP_TZ });

export interface HomeViewProps {
  firstName: string;
  /** Aviso de erro de carregamento (acima de tudo). */
  alert?: ReactNode;
  /** Checklist de ativação, entre o cabeçalho e o saldo. */
  banner?: ReactNode;
  hero: HeroBalanceProps;
  /** Ações do cabeçalho: cobrar via Pix e sacar. */
  onPix: () => void;
  onWithdraw: () => void;
  today: TodayPulseProps;
  tasks: PendingTask[];
  chart: RevenueChartProps;
  performance: PerformanceProps;
  statement: StatementProps;
}

/**
 * Página Início do seller, só apresentação: recebe tudo pronto de `Dashboard`.
 * Cabeçalho com as duas ações de dinheiro, faixa do saldo e, embaixo, duas colunas:
 * à esquerda o gráfico e as transações; à direita hoje, aprovação e os atalhos de API.
 */
export function HomeView(p: HomeViewProps) {
  const now = new Date();
  return (
    <div className="vzs-home vp-fade">
      {p.alert}

      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="vzs-mono-label first-letter:uppercase">{dateLine(now)}</p>
          <h1 className="vzs-title mt-1.5">{greeting(saoPauloHour(now))}, {p.firstName}</h1>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 md:flex">
          <button type="button" onClick={p.onPix} className="vp-cta"><QrCode className="h-4 w-4" strokeWidth={2.2} />Cobrar via Pix</button>
          <button type="button" onClick={p.onWithdraw} className="vp-ghost"><ArrowDownToLine className="h-4 w-4" />Sacar</button>
        </div>
      </header>

      {p.banner}

      <HeroBalance {...p.hero} />

      <PendingTasks items={p.tasks} />

      {/*
        Computador: duas linhas, cada uma com os painéis da mesma altura (gráfico | hoje; transações | aprovação + API).
        Celular: uma coluna na ordem hoje, gráfico, transações, aprovação, API.
      */}
      <div className="vzs-h-grid">
        <div className="vzs-h-slot" data-o="2" data-area="chart"><RevenueChart {...p.chart} /></div>
        <div className="vzs-h-slot" data-o="1" data-area="today"><TodayPulse {...p.today} /></div>
        <div className="vzs-h-slot" data-o="3" data-area="list"><Statement {...p.statement} /></div>
        <div className="vzs-h-stack" data-area="side">
          <div className="vzs-h-slot" data-o="4"><Performance {...p.performance} /></div>
          <div className="vzs-h-slot" data-o="5"><DevShortcuts /></div>
        </div>
      </div>
    </div>
  );
}
