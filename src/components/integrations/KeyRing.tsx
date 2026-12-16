import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { KEY_EXPIRING_DAYS, keyLife, type ApiKeyRow, type KeyState } from "./intMeta";

/**
 * A validade da chave numa barra fina: começa cheia no dia em que a chave nasce e esvazia até vencer.
 * Ao lado, os dias que faltam. Violeta enquanto há tempo, âmbar nos últimos dias, vermelho quando vence.
 * Revogada e pausada perdem a cor: não autenticam, então a validade deixa de ser o que importa.
 * (O nome KeyRing ficou do desenho anterior, em anel; os testes e quem importa continuam iguais.)
 */
export function KeyRing({ k, state, now }: { k: ApiKeyRow; state: KeyState; now?: number }) {
  const { fraction, days } = keyLife(k, now);
  const dead = state === "revoked";
  const soon = state === "active" && days !== null && days <= KEY_EXPIRING_DAYS;
  const tone = state === "expired" ? "text-destructive" : dead || state === "paused" ? "text-muted-foreground/60" : soon ? "text-warning" : "text-primary";
  const arc = dead || state === "expired" ? 0 : fraction;

  // A barra enche uma vez, quando a lista aparece; com movimento reduzido ela já nasce no lugar.
  const [on, setOn] = useState(false);
  useEffect(() => { const id = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(id); }, []);

  const text = state === "revoked" ? "Não vale mais" : state === "expired" ? "Vencida" : days === null ? "Sem validade" : null;

  return (
    <span className={cn("vzi-life", tone)} role="img" aria-label={label(state, days)}>
      <span className="vzi-life-txt" aria-hidden>
        {text ? <span className="text-muted-foreground">{text}</span> : (
          <><b className={state === "paused" ? "text-muted-foreground" : soon ? "text-warning" : "text-foreground"}>{days}</b><span className="text-muted-foreground">{days === 1 ? "dia restante" : "dias restantes"}</span></>
        )}
      </span>
      <span className="vzi-life-track" aria-hidden><span className="vzi-life-fill" style={{ width: `${on ? Math.max(arc * 100, arc > 0 ? 2 : 0) : 0}%` }} /></span>
    </span>
  );
}

function label(state: KeyState, days: number | null): string {
  if (state === "revoked") return "Chave revogada";
  if (state === "expired") return "Chave expirada";
  if (days === null) return "Chave sem validade";
  return `Faltam ${days} ${days === 1 ? "dia" : "dias"} para a chave expirar`;
}
