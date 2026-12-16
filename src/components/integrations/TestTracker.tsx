import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { deliveryKind, deliveryOutcome, eventLabel, isStuck, retryIn, type DeliveryRow } from "./webhookMeta";

type Step = "todo" | "now" | "done" | "bad";

/** Mostra o caminho de um teste ou reenvio ao vivo (fila, envio, resposta), sem sair da tela do endpoint. */
export function TestTracker({ row, event, verb, onOpen, onDismiss }: {
  row: DeliveryRow | null; event: string; verb: "Teste" | "Reenvio"; onOpen: () => void; onDismiss: () => void;
}) {
  const kind = row ? deliveryKind(row) : "queued";
  const steps: [Step, Step, Step] =
    kind === "queued" ? ["now", "todo", "todo"]
    : kind === "sending" ? ["done", "now", "todo"]
    : kind === "success" ? ["done", "done", "done"]
    : ["done", "done", "bad"]; // retrying e exhausted: o servidor respondeu, mas não com sucesso

  let message: string;
  if (kind === "queued") message = row && isStuck(row) ? "Está demorando mais que o normal. Costuma sair em até 1 minuto." : "Na fila. O envio sai em até 1 minuto.";
  else if (kind === "sending") message = "Enviando para o seu servidor…";
  else if (kind === "success") message = `Chegou. ${deliveryOutcome(row!)}.`;
  else if (kind === "retrying") message = `${deliveryOutcome(row!).replace(/\. Vamos tentar de novo\.$/, "")}. Nova tentativa ${retryIn(row!.next_retry_at)}.`;
  else message = `Não chegou. ${deliveryOutcome(row!)}.`;

  const tone = kind === "success" ? "text-success" : kind === "exhausted" ? "text-destructive" : "text-foreground";
  const labels = ["Na fila", "Enviando", kind === "success" ? "Respondeu" : kind === "exhausted" || kind === "retrying" ? "Falhou" : "Resposta"];

  return (
    <div role="status" aria-live="polite" className="vzi-track">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-[13.5px] font-semibold text-foreground">
            <span className="vzi-dot" data-tone={kind === "success" ? "ok" : kind === "exhausted" ? "bad" : "live"} aria-hidden />
            {verb}: {eventLabel(event)}
          </p>
          <p className={cn("mt-1 text-[13px] leading-snug", tone)}>{message}</p>
        </div>
        <button type="button" onClick={onDismiss} aria-label="Fechar acompanhamento" className="vzi-btn" data-v="quiet" data-icon><X /></button>
      </div>
      <ol className="vzi-steps" aria-label="Etapas">
        {steps.map((st, i) => <li key={i} data-s={st}><i aria-hidden />{labels[i]}</li>)}
      </ol>
      {row && kind !== "queued" && kind !== "sending" && (
        <button type="button" onClick={onOpen} className="vzi-link mt-3">Ver o que enviamos e a resposta</button>
      )}
    </div>
  );
}
