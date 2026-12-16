import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { uniqueChannelName } from "@/lib/realtime";
import { cn } from "@/lib/utils";
import "@/styles/vz-vendas.css";

type TxEvent = {
  id: string;
  transaction_id: string;
  event_type: string;
  description: string;
  actor: string;
  acquirer_slug: string | null;
  visibility: "public" | "admin";
  metadata: Record<string, unknown> | null;
  created_at: string;
};

interface Props {
  transactionId: string;
  /** admin sees everything; sellers see only public events (RLS enforced) */
  variant?: "admin" | "seller";
  className?: string;
}

const dt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "medium",
});

type EventVisual = {
  tone: "primary" | "success" | "warning" | "destructive" | "info" | "muted";
  label: string;
};

const EVENT_MAP: Record<string, EventVisual> = {
  created: { tone: "primary", label: "Criada" },
  pix_generated: { tone: "info", label: "PIX gerado" },
  acquirer_routed: { tone: "info", label: "Roteado" },
  acquirer_switched: { tone: "warning", label: "Adquirente trocada" },
  polling_check: { tone: "muted", label: "Polling" },
  postback_received: { tone: "info", label: "Postback recebido" },
  paid: { tone: "success", label: "Pago" },
  approved: { tone: "success", label: "Aprovada" },
  expired: { tone: "muted", label: "Expirada" },
  refunded: { tone: "warning", label: "Reembolsada" },
  chargeback: { tone: "destructive", label: "Chargeback" },
  dispute_opened: { tone: "destructive", label: "Disputa" },
  canceled: { tone: "muted", label: "Cancelada" },
  status_changed: { tone: "muted", label: "Status" },
};

function visualFor(type: string): EventVisual {
  return EVENT_MAP[type] || { tone: "muted", label: type };
}

/** Sellers never see provider names — everything is branded VetzPay. */
const BRAND_LABEL = "VetzPay";
function maskAcquirer(text: string | null | undefined, variant: "admin" | "seller"): string {
  if (!text) return "";
  if (variant === "admin") return text;
  return BRAND_LABEL;
}

function metaSummary(ev: TxEvent, variant: "admin" | "seller"): string | null {
  const m = ev.metadata || {};
  const parts: string[] = [];
  if (ev.event_type === "acquirer_switched") {
    const from = m["from"] as string | undefined;
    const to = m["to"] as string | undefined;
    if (variant === "admin" && from && to) {
      parts.push(`${from.toUpperCase()} → ${to.toUpperCase()}`);
    } else if (variant === "seller") {
      parts.push("Roteamento atualizado");
    }
    if (m["reason"] && variant === "admin") parts.push(String(m["reason"]));
  } else if (ev.event_type === "expired") {
    const reason = (m["reason"] as string) || "Prazo do PIX vencido";
    parts.push(reason);
  } else if (ev.event_type === "postback_received" && variant === "admin") {
    if (m["gateway_status"]) parts.push(`status: ${m["gateway_status"]}`);
    if (m["event_id"]) parts.push(`event: ${m["event_id"]}`);
  } else if (ev.event_type === "polling_check" && variant === "admin") {
    if (m["result"]) parts.push(String(m["result"]));
  } else if (ev.event_type === "pix_generated") {
    if (m["expires_at"]) {
      try {
        parts.push(`Expira em ${dt.format(new Date(String(m["expires_at"])))}`);
      } catch {
        /* ignore */
      }
    }
  } else if (ev.event_type === "created" || ev.event_type === "acquirer_routed") {
    if (variant === "admin" && ev.acquirer_slug) parts.push(ev.acquirer_slug.toUpperCase());
    else if (variant === "seller") parts.push(BRAND_LABEL);
  }
  return parts.length ? parts.join(" · ") : null;
}

export function TransactionTimeline({ transactionId, variant = "seller", className }: Props) {
  const [events, setEvents] = useState<TxEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);

    const load = async () => {
      const { data, error: err } = await supabase
        .from("transaction_events")
        .select("*")
        .eq("transaction_id", transactionId)
        .order("created_at", { ascending: true });

      if (!alive) return;
      if (err) {
        setError(err.message);
      } else {
        setEvents((data as TxEvent[]) || []);
        setError(null);
      }
      setLoading(false);
    };

    void load();

    const channel = supabase
      .channel(uniqueChannelName(`tx-events-${transactionId}`))
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "transaction_events",
          filter: `transaction_id=eq.${transactionId}`,
        },
        (payload) => {
          if (!alive) return;
          setEvents((prev) => {
            if (prev.some((e) => e.id === (payload.new as TxEvent).id)) return prev;
            const next = [...prev, payload.new as TxEvent];
            next.sort((a, b) => a.created_at.localeCompare(b.created_at));
            return next;
          });
        },
      )
      .subscribe();

    return () => {
      alive = false;
      void supabase.removeChannel(channel);
    };
  }, [transactionId]);

  if (loading) {
    return (
      <div className={cn("space-y-3", className)} aria-busy="true">
        {[0, 1, 2].map((i) => <span key={i} className="vzv-skel" style={{ height: 30 }} />)}
      </div>
    );
  }

  if (error) {
    return <p className={cn("vzv-tl-msg", className)} data-tone="danger">Não foi possível carregar o histórico: {error}</p>;
  }

  if (events.length === 0) {
    return <p className={cn("vzv-tl-msg", className)}>Sem eventos registrados ainda.</p>;
  }

  return (
    <ol className={cn("vzv-tl", className)}>
      {events.map((ev) => {
        const v = visualFor(ev.event_type);
        const summary = metaSummary(ev, variant);
        const isAdminOnly = ev.visibility === "admin";
        const tag = variant === "admin"
          ? ev.acquirer_slug
          : (ev.acquirer_slug || ev.event_type === "created" || ev.event_type === "acquirer_routed") ? BRAND_LABEL : null;

        return (
          <li key={ev.id}>
            <span aria-hidden className="vzv-tl-dot" data-tone={v.tone} />
            <div className="min-w-0">
              <div className="vzv-tl-line">
                <span className="vzv-tl-label">{v.label}</span>
                {tag && <span className="vzv-tag">{tag}</span>}
                {isAdminOnly && variant === "admin" && <span className="vzv-tag text-warning">admin</span>}
                <time className="vzv-tl-time" dateTime={ev.created_at}>{dt.format(new Date(ev.created_at))}</time>
              </div>
              <p className="vzv-tl-text">{maskAcquirer(ev.description, variant)}</p>
              {summary && <p className="vzv-tl-meta">{summary}</p>}
              {variant === "admin" && ev.metadata && Object.keys(ev.metadata).length > 0 && (
                <details>
                  <summary className="vzv-tl-more">metadata</summary>
                  <pre className="vzv-tl-pre">{JSON.stringify(ev.metadata, null, 2)}</pre>
                </details>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default TransactionTimeline;
