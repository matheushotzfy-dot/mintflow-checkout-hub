import { ago } from "./intMeta";
import type { PulseMap } from "./useWebhookFeed";
import { Badge, type VziTone } from "./vzi";
import { endpointHealth, eventsSummary, hostOf, pathOf, pulseTicks, type HealthKind, type WebhookRow } from "./webhookMeta";

export const HEALTH_TONE: Record<HealthKind, VziTone> = { ok: "ok", failing: "bad", retrying: "warn", paused: "idle", idle: "idle" };

/** Os endpoints numa lista: endereço, situação, as últimas entregas em traços e os eventos. */
export function EndpointList({ rows, pulses, selectedId, onSelect }: {
  rows: WebhookRow[]; pulses: PulseMap | undefined; selectedId: string | null; onSelect: (id: string) => void;
}) {
  return (
    <ul aria-label="Seus endpoints">
      {rows.map((w) => {
        const list = pulses?.[w.id];
        const h = endpointHealth(list, w.is_active);
        const last = list?.[0];
        const ticks = pulseTicks(list ?? [], 24);
        return (
          <li key={w.id} className="vzi-row" aria-current={w.id === selectedId ? "true" : undefined}>
            <button type="button" className="vzi-ep" aria-current={w.id === selectedId} onClick={() => onSelect(w.id)}>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="vzi-ep-host min-w-0 flex-1 truncate">{hostOf(w.url)}</span>
                  <Badge tone={HEALTH_TONE[h.kind]}>{h.label}</Badge>
                </span>
                <span className="vzi-ep-path mt-0.5 block truncate" title={w.url}>{pathOf(w.url) || "/"}</span>
                <span className="mt-2.5 flex items-end justify-between gap-3">
                  <span className="vzi-spark" aria-hidden>{ticks.map((t, i) => <i key={i} data-k={t} />)}</span>
                  <span className="text-[11.5px] text-muted-foreground">{last ? ago(last.created_at) : list ? "sem entregas" : ""}</span>
                </span>
                <span className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[12px] text-muted-foreground">
                  <span className={h.kind === "failing" ? "font-medium text-destructive" : undefined}>{list ? h.detail : "Carregando entregas"}</span>
                  <span>{eventsSummary(w.events)}</span>
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
