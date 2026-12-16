import { useState, type ReactNode } from "react";
import { AlertTriangle, ArrowLeft, Ban, BadgeCheck, CircleX, KeyRound, Landmark, Loader2, Pencil, Receipt, RefreshCw, Send, ShieldAlert, Timer, Trash2, Undo2, type LucideIcon } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { dateLabel } from "./intMeta";
import { HEALTH_TONE } from "./EndpointList";
import { Badge, CopyButton } from "./vzi";
import { SignatureGuide } from "./SignatureGuide";
import { DEFAULT_TEST_EVENT, endpointEventLabels, eventsSummary, hostOf, testableEvents, type EndpointHealth, type WebhookRow } from "./webhookMeta";

export type EndpointTab = "deliveries" | "test" | "settings";

const EVENT_ICON: Record<string, LucideIcon> = {
  "payment.created": Receipt, "payment.approved": BadgeCheck, "payment.failed": CircleX, "payment.expired": Timer,
  "payment.refunded": Undo2, "chargeback.received": ShieldAlert, "payout.approved": Landmark, "payout.rejected": Ban,
};

const TABS: Array<{ id: EndpointTab; label: string }> = [
  { id: "deliveries", label: "Entregas" },
  { id: "test", label: "Testar" },
  { id: "settings", label: "Configurações" },
];

export interface EndpointDetailProps {
  w: WebhookRow;
  health: EndpointHealth;
  tab: EndpointTab;
  onTab: (tab: EndpointTab) => void;
  busy: boolean;
  onBack: () => void;
  onToggle: () => void;
  onTest: (event: string) => void;
  onEdit: () => void;
  onRotate: () => void;
  onDelete: () => void;
  onResendFailed: () => void;
  bulkBusy: boolean;
  /** Acompanhamento ao vivo do teste ou reenvio deste endpoint. */
  tracker?: ReactNode;
  /** Histórico de entregas. */
  children: ReactNode;
}

/**
 * O endpoint aberto em três abas. Entregas: o que chegou e o que falhou, com reenvio. Testar: escolher um
 * evento e ver o envio ao vivo. Configurações: URL, eventos, chave de assinatura, pausar e excluir.
 */
export function EndpointDetail(p: EndpointDetailProps) {
  const { w } = p;
  const events = testableEvents(w.events);
  const [event, setEvent] = useState(() => (events.some((e) => e.key === DEFAULT_TEST_EVENT) ? DEFAULT_TEST_EVENT : events[0]?.key ?? DEFAULT_TEST_EVENT));
  const picked = events.find((e) => e.key === event) ?? events[0];
  const ev = endpointEventLabels(w.events);

  return (
    <section className="vzi-panel" aria-label={`Endpoint ${hostOf(w.url)}`}>
      <header className="vzi-ep-head">
        <button type="button" className="vzi-btn vzi-hide-xl mb-3" data-v="quiet" data-size="sm" onClick={p.onBack}>
          <ArrowLeft />Endpoints
        </button>
        <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
          <div className="min-w-0 flex-1 basis-[260px]">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="vzi-method" data-m="POST" aria-hidden>POST</span>
              <h2 className="min-w-0 break-all text-[19px] font-semibold leading-tight text-foreground">{hostOf(w.url)}</h2>
              <Badge tone={HEALTH_TONE[p.health.kind]}>{p.health.label}</Badge>
            </div>
            <p className="vzi-url">
              <code className="vzi-mono">{w.url}</code>
              <CopyButton text={w.url} toast="URL copiada." label="Copiar URL" />
            </p>
          </div>
          <label className="vzi-toggle shrink-0">
            <Switch checked={w.is_active} disabled={p.busy} onCheckedChange={p.onToggle} aria-label={w.is_active ? "Pausar o endpoint" : "Reativar o endpoint"} />
            {w.is_active ? "Recebendo eventos" : "Pausado"}
          </label>
        </div>
      </header>

      <dl className="vzi-facts">
        <div><dt>Situação</dt><dd>{p.health.detail}</dd></div>
        <div><dt>Eventos</dt><dd>{eventsSummary(w.events)}</dd></div>
        <div><dt>Assinatura</dt><dd className="vzi-mono !text-[12.5px]">{w.secret_masked ?? "whsec_••••"}</dd></div>
        <div><dt>Criado em</dt><dd>{dateLabel(w.created_at)}</dd></div>
      </dl>

      <div role="tablist" aria-label="Seções do endpoint" className="vzi-tabs vzi-subtabs">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" id={`wh-tab-${t.id}`} aria-selected={p.tab === t.id} aria-controls={`wh-panel-${t.id}`} onClick={() => p.onTab(t.id)}>
            {t.label}{t.id === "deliveries" && p.health.failed > 0 && <span className="vzi-tab-count">{p.health.failed}</span>}
          </button>
        ))}
      </div>

      {p.tab === "deliveries" && (
        <div role="tabpanel" id="wh-panel-deliveries" aria-labelledby="wh-tab-deliveries" className="vzi-in">
          {p.tracker && <div className="px-5 pt-4">{p.tracker}</div>}
          {p.health.failed > 0 && w.is_active && (
            <div className="vzi-notice mx-5 mt-4" data-tone="bad">
              <AlertTriangle aria-hidden />
              <p className="min-w-0 flex-1">
                <strong>{p.health.failed === 1 ? "1 entrega não chegou" : `${p.health.failed} entregas não chegaram`}.</strong> Abra uma para ver o motivo; depois de corrigir o servidor, reenvie.
              </p>
              <button type="button" className="vzi-btn" data-size="sm" disabled={p.bulkBusy} onClick={p.onResendFailed}>
                {p.bulkBusy ? <Loader2 className="animate-spin motion-reduce:animate-none" /> : <RefreshCw />}
                {p.health.failed === 1 ? "Reenviar" : "Reenviar todas"}
              </button>
            </div>
          )}
          {p.children}
        </div>
      )}

      {p.tab === "test" && (
        <div role="tabpanel" id="wh-panel-test" aria-labelledby="wh-tab-test" className="vzi-in px-5 pb-6 pt-5">
          {p.tracker && <div className="mb-5">{p.tracker}</div>}
          <p className="max-w-[64ch] text-[13.5px] leading-relaxed text-muted-foreground">
            Escolha um evento e envie. O teste chega no mesmo formato do evento real, com <code className="vzi-ic">"test": true</code> no corpo, e você acompanha aqui a resposta do servidor.
          </p>
          {!w.is_active ? (
            <p className="vzi-notice mt-4" data-tone="warn">Reative o endpoint para enviar testes.</p>
          ) : (
            <>
              <div role="radiogroup" aria-label="Evento do teste" className="vzi-pick mt-4">
                {events.map((e) => {
                  const Icon = EVENT_ICON[e.key] ?? Send;
                  return (
                    <button key={e.key} type="button" role="radio" aria-checked={event === e.key} onClick={() => setEvent(e.key)}>
                      <Icon aria-hidden />
                      <span className="min-w-0">
                        <span className="block text-[13.5px] font-medium text-foreground">{e.label}</span>
                        <span className="vzi-mono block text-[11px] text-muted-foreground">{e.key}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <button type="button" className="vzi-btn mt-5" data-v="primary" disabled={p.busy} onClick={() => p.onTest(picked?.key ?? DEFAULT_TEST_EVENT)}>
                {p.busy ? <Loader2 className="animate-spin motion-reduce:animate-none" /> : <Send />}Enviar teste de {picked?.label.toLowerCase()}
              </button>
            </>
          )}
        </div>
      )}

      {p.tab === "settings" && (
        <div role="tabpanel" id="wh-panel-settings" aria-labelledby="wh-tab-settings" className="vzi-in pb-5">
          <dl className="vzi-dl">
            <div>
              <dt>URL</dt>
              <dd><code className="vzi-mono break-all text-[12.5px]">{w.url}</code></dd>
              <button type="button" className="vzi-btn" data-size="sm" onClick={p.onEdit}><Pencil />Editar</button>
            </div>
            <div>
              <dt>Eventos</dt>
              <dd>{ev.all ? "Todos os eventos" : <span className="flex flex-wrap gap-1.5">{ev.labels.map((l) => <span key={l} className="vzi-tag">{l}</span>)}</span>}</dd>
              <button type="button" className="vzi-btn" data-size="sm" onClick={p.onEdit}><Pencil />Editar</button>
            </div>
            <div>
              <dt>Chave de assinatura</dt>
              <dd>{w.secret_masked ? <code className="vzi-mono text-[12.5px]">{w.secret_masked}</code> : "Guardada com segurança"}<span className="mt-0.5 block text-[12px] text-muted-foreground">Ela aparece inteira só quando é gerada.</span></dd>
              <button type="button" className="vzi-btn" data-size="sm" onClick={p.onRotate}><KeyRound />Gerar nova</button>
            </div>
          </dl>

          <div className="mx-5 mt-2"><SignatureGuide flat /></div>

          <div className="vzi-notice mx-5 mt-4 items-center" data-tone="bad">
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold text-foreground">Excluir endpoint</p>
              <p className="text-[12.5px]">Para de receber eventos e o histórico de entregas é apagado.</p>
            </div>
            <button type="button" className="vzi-btn" data-size="sm" data-v="danger" onClick={p.onDelete}><Trash2 />Excluir</button>
          </div>
        </div>
      )}
    </section>
  );
}
