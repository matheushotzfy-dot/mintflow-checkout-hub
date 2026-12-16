import { useState } from "react";
import { ChevronDown, Lightbulb, Loader2, RefreshCw, Send } from "lucide-react";
import { copyText } from "@/components/seller-ui/copy";
import { Code, Empty, Skel } from "./vzi";
import { cn } from "@/lib/utils";
import { ago, dateTimeLabel } from "./intMeta";
import { useDeliveryDetail } from "./useWebhookFeed";
import {
  DELIVERY_META, MAX_ATTEMPTS, deliveryHint, deliveryKind, deliveryOutcome, eventLabel, formatJson, isStuck, isTestDelivery, retryIn,
  type DeliveryKind, type DeliveryRow, type WebhookRow,
} from "./webhookMeta";

type StatusFilter = "all" | "failed" | "open" | "success";
const PAGE = 20;

const isOpenKind = (k: DeliveryKind) => k === "queued" || k === "sending" || k === "retrying";

export interface DeliveryLogProps {
  rows: DeliveryRow[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  endpoint: WebhookRow;
  expandedId: string | null;
  onExpand: (id: string | null) => void;
  trackedId: string | null;
  limit: number;
  onLoadMore: () => void;
  onResend: (d: DeliveryRow) => void;
  resendingId: string | null;
  onTest: () => void;
}

/** Histórico do endpoint aberto. Cada linha abre ali mesmo, sem diálogo: o que enviamos, o que o servidor respondeu e o que fazer. */
export function DeliveryLog(p: DeliveryLogProps) {
  const [status, setStatus] = useState<StatusFilter>("all");
  const [shown, setShown] = useState(PAGE);

  if (p.error) {
    return (
      <Empty title="Não foi possível carregar as entregas" text="Confira sua conexão e tente de novo.">
        <button type="button" className="vzi-btn" onClick={p.onRetry}>Tentar de novo</button>
      </Empty>
    );
  }
  if (p.loading) {
    return <div className="space-y-2 px-5 py-5" aria-busy="true">{Array.from({ length: 4 }, (_, i) => <Skel key={i} h={44} />)}</div>;
  }
  if (p.rows.length === 0) {
    return (
      <Empty icon={<Send aria-hidden />} title="Nenhuma entrega ainda" text="Envie um teste para ver, aqui mesmo, o que o seu servidor recebe e o que ele responde. Quando houver uma venda, ela aparece nesta lista.">
        {p.endpoint.is_active
          ? <button type="button" className="vzi-btn" data-v="primary" onClick={p.onTest}><Send />Enviar teste</button>
          : <p className="text-[13px] text-muted-foreground">Reative o endpoint para receber eventos e enviar testes.</p>}
      </Empty>
    );
  }

  const counts = { all: p.rows.length, failed: 0, open: 0, success: 0 };
  for (const r of p.rows) { const k = deliveryKind(r); if (k === "exhausted") counts.failed++; else if (isOpenKind(k)) counts.open++; else counts.success++; }
  const filtered = p.rows.filter((r) => {
    const k = deliveryKind(r);
    return status === "all" || (status === "failed" && k === "exhausted") || (status === "open" && isOpenKind(k)) || (status === "success" && k === "success");
  });
  const visible = filtered.slice(0, shown);
  const canLoadMore = p.rows.length >= p.limit;
  const hasMore = filtered.length > shown || (status === "all" && canLoadMore);
  const opts: Array<{ value: StatusFilter; label: string; count: number }> = [
    { value: "all", label: "Todas", count: counts.all },
    { value: "failed", label: "Falharam", count: counts.failed },
    { value: "open", label: "Em andamento", count: counts.open },
    { value: "success", label: "Entregues", count: counts.success },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-3 pt-4">
        <div className="vzi-seg" role="group" aria-label="Filtrar entregas">
          {opts.map((o) => (
            <button key={o.value} type="button" aria-pressed={status === o.value} onClick={() => { setStatus(o.value); setShown(PAGE); }}>
              {o.label}<span>{o.count}</span>
            </button>
          ))}
        </div>
        <span className="vzi-label vzi-mono hidden sm:inline">atualiza sozinho</span>
      </div>

      {filtered.length === 0 ? (
        <Empty title="Nenhuma entrega nesse filtro">
          <button type="button" className="vzi-btn" data-size="sm" onClick={() => setStatus("all")}>Ver todas</button>
        </Empty>
      ) : (
        <ul className="border-t border-border">
          {visible.map((d) => (
            <Row key={d.id} d={d} endpoint={p.endpoint} open={p.expandedId === d.id} tracked={p.trackedId === d.id}
              onToggle={() => p.onExpand(p.expandedId === d.id ? null : d.id)} onResend={() => p.onResend(d)} resending={p.resendingId === d.id} />
          ))}
        </ul>
      )}

      {hasMore && (
        <div className="border-t border-border px-5 py-3 text-center">
          <button type="button" className="vzi-btn" data-v="quiet" data-size="sm" onClick={() => { if (filtered.length <= shown) p.onLoadMore(); setShown((n) => n + PAGE); }}>Mostrar mais</button>
        </div>
      )}
    </div>
  );
}

function Row({ d, endpoint, open, tracked, onToggle, onResend, resending }: {
  d: DeliveryRow; endpoint: WebhookRow; open: boolean; tracked: boolean; onToggle: () => void; onResend: () => void; resending: boolean;
}) {
  const kind = deliveryKind(d);
  const test = isTestDelivery(d);
  const outcome = isStuck(d) ? "Está demorando mais que o normal. Costuma sair em até 1 minuto." : deliveryOutcome(d);
  const code = d.response_status ? String(d.response_status) : kind === "queued" ? "fila" : kind === "sending" ? "…" : "—";
  return (
    <li className={cn("vzi-row", tracked && "!bg-[hsl(var(--vz-cyan)/.05)]")}>
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={`dl-${d.id}`} className="vzi-log-row">
        <span className="vzi-code-status" data-k={kind}>{code}<span className="sr-only"> {DELIVERY_META[kind].label}</span></span>
        <span className="min-w-0">
          <span className="flex items-center gap-2">
            <span className="vzi-mono truncate text-[12.5px] text-foreground">{d.event}</span>
            {test && <span className="vzi-tag !h-[18px] !text-[10.5px]">teste</span>}
          </span>
          <span className="block truncate text-[12px] text-muted-foreground">{eventLabel(d.event)}</span>
        </span>
        <span className="col-start-3 row-start-1 flex items-center gap-2 justify-self-end md:col-start-4">
          <span className="vzi-mono text-[11.5px] text-muted-foreground" title={dateTimeLabel(d.created_at)}>{ago(d.created_at)}</span>
          <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform md:hidden motion-reduce:transition-none", open && "rotate-180")} />
        </span>
        <span className="col-span-3 col-start-1 pl-[66px] text-[12.5px] leading-snug text-muted-foreground md:col-span-1 md:col-start-3 md:row-start-1 md:pl-0">{outcome}</span>
        <span className="hidden md:col-start-5 md:row-start-1 md:block"><ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform motion-reduce:transition-none", open && "rotate-180")} /></span>
      </button>
      {open && <Detail d={d} endpoint={endpoint} onResend={onResend} resending={resending} id={`dl-${d.id}`} />}
    </li>
  );
}

function Detail({ d, endpoint, onResend, resending, id }: { d: DeliveryRow; endpoint: WebhookRow; onResend: () => void; resending: boolean; id: string }) {
  const q = useDeliveryDetail(d.id, d.status, d.attempt);
  const kind = deliveryKind(d);
  const hint = deliveryHint(d);
  const payload = q.data ? formatJson(q.data.payload) : "";
  const canResend = kind === "success" || kind === "exhausted";
  const when = kind === "success" && d.delivered_at ? `Entregue em ${dateTimeLabel(d.delivered_at)}` : kind === "retrying" ? `Próxima tentativa ${retryIn(d.next_retry_at)}` : `Criada em ${dateTimeLabel(d.created_at)}`;
  const status = d.response_status ? `HTTP ${d.response_status}` : "sem resposta";

  return (
    <div id={id} className="vzi-in space-y-3 bg-muted/25 px-5 pb-5 pt-2">
      {hint && (
        <p className="vzi-notice" data-tone="violet"><Lightbulb aria-hidden /><span className="text-foreground">{hint}</span></p>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
        <section className="min-w-0" aria-label="O que enviamos">
          {q.isError ? <p role="alert" className="vzi-notice" data-tone="bad">Não foi possível carregar os dados desta entrega.</p>
            : !q.data ? <Skel h={160} />
            : <Code code={payload} lang="json" toast="Dados copiados." maxHeight={280} head={<span><span className="vzi-method mr-2" data-m="POST">POST</span>o que enviamos</span>} />}
        </section>
        <section className="min-w-0" aria-label="O que o seu servidor respondeu">
          <div className="vzi-code">
            <div className="vzi-code-head">
              <span>resposta do seu servidor</span>
              <span className={cn("vzi-code-status !w-auto px-2", "mr-1")} data-k={d.response_status && d.response_status < 300 ? "success" : d.response_status ? "exhausted" : undefined}>{status}</span>
            </div>
            {q.data?.response_body
              ? <pre tabIndex={0} className="!whitespace-pre-wrap break-all" style={{ maxHeight: 280 }}>{q.data.response_body}</pre>
              : <p className="px-4 py-4 text-[12.5px] text-muted-foreground">{d.response_status ? "O servidor não devolveu conteúdo." : "O servidor não chegou a responder."}</p>}
          </div>
        </section>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
        <p className="min-w-0 text-[12px] leading-relaxed text-muted-foreground">
          Tentativa {Math.min(Math.max(d.attempt, 1), MAX_ATTEMPTS)} de {MAX_ATTEMPTS}, {when.charAt(0).toLowerCase() + when.slice(1)}.{" "}
          <button type="button" onClick={() => { void copyText(d.id, "ID copiado."); }} className="vzi-mono underline-offset-2 hover:underline" title="Copiar o ID da entrega (X-VetzPay-Delivery)">{d.id.slice(0, 8)}</button>
        </p>
        {canResend && (
          <button type="button" className="vzi-btn" data-size="sm" disabled={resending || !endpoint.is_active} onClick={onResend}
            title={endpoint.is_active ? "Envia de novo, com o mesmo ID de entrega" : "Reative o endpoint para reenviar"}>
            {resending ? <Loader2 className="animate-spin motion-reduce:animate-none" /> : <RefreshCw />}Reenviar
          </button>
        )}
      </div>
    </div>
  );
}
