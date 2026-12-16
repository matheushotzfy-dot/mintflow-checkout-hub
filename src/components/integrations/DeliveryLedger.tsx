import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { ago, dateTimeLabel } from "./intMeta";
import { DELIVERY_META, MAX_ATTEMPTS, deliveryKind, deliveryOutcome, eventLabel, isStuck, type DeliveryRow } from "./webhookMeta";

export interface DeliveryLedgerProps {
  rows: DeliveryRow[]; hostById: Map<string, string>; onOpen: (d: DeliveryRow) => void; footer?: ReactNode;
  /** Títulos e textos que mudam entre webhooks e apps. */
  targetHeader?: string; targetGone?: string; describe?: (d: DeliveryRow) => string;
}

/** Registro de envios em formato de log: código da resposta, evento, destino, o que aconteceu e quando. */
export function DeliveryLedger({ rows, hostById, onOpen, footer, targetHeader = "Endpoint", targetGone = "Endpoint removido", describe = (d) => deliveryOutcome(d) }: DeliveryLedgerProps) {
  return (
    <section className="vzi-panel" aria-label="Entregas">
      <div className="vzi-thead vzi-act-cols" aria-hidden>
        <span>Resp.</span><span>Evento</span><span>{targetHeader}</span><span>O que aconteceu</span><span>Quando</span>
      </div>
      <ul aria-label="Histórico de entregas">
        {rows.map((d) => {
          const kind = deliveryKind(d);
          const meta = DELIVERY_META[kind];
          const stuck = isStuck(d);
          const code = d.response_status ? String(d.response_status) : kind === "queued" ? "fila" : kind === "sending" ? "…" : "—";
          return (
            <li key={d.id} className="vzi-row">
              <button type="button" onClick={() => onOpen(d)} aria-label={`Ver detalhes: ${eventLabel(d.event)}, ${meta.label}`} className="vzi-act-grid">
                <span className="vzi-code-status" data-k={kind}>{code}</span>
                <span className="min-w-0">
                  <span className="vzi-mono block truncate text-[12.5px] text-foreground">{d.event}</span>
                  <span className="block truncate text-[12px] text-muted-foreground">{eventLabel(d.event)}{d.attempt > 1 ? `, tentativa ${d.attempt} de ${MAX_ATTEMPTS}` : ""}</span>
                </span>
                <span className="col-start-3 row-start-1 flex items-center gap-2 justify-self-end lg:hidden"><span className="vzi-mono text-[11.5px] text-muted-foreground">{ago(d.created_at)}</span><ChevronRight className="h-4 w-4 text-muted-foreground" /></span>
                <span className="col-span-3 truncate pl-[68px] text-[12.5px] text-foreground/80 lg:col-span-1 lg:pl-0">{hostById.get(d.webhook_config_id) ?? targetGone}</span>
                <span className="col-span-3 pl-[68px] text-[12.5px] leading-snug text-muted-foreground lg:col-span-1 lg:pl-0">
                  {stuck ? "Está demorando mais que o normal. Costuma sair em até 1 minuto." : describe(d)}
                </span>
                <span className="vzi-mono hidden text-[11.5px] text-muted-foreground lg:block" title={dateTimeLabel(d.created_at)}>{ago(d.created_at)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {footer}
    </section>
  );
}
