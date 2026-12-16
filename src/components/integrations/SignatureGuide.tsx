import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ShieldCheck } from "lucide-react";
import { Code } from "./vzi";
import { cn } from "@/lib/utils";
import { RETRY_PLAN } from "./webhookMeta";

export const VERIFY_SNIPPET = `import crypto from "node:crypto";

// rawBody: o corpo exatamente como chegou, antes de virar objeto
export function isFromCoinPag(rawBody, signatureHeader, secret) {
  const parts = Object.fromEntries(signatureHeader.split(",").map((p) => p.split("=")));
  const expected = crypto.createHmac("sha256", secret).update(\`\${parts.t}.\${rawBody}\`).digest("hex");
  const fresh = Math.abs(Date.now() / 1000 - Number(parts.t)) < 300;
  const a = Buffer.from(parts.v1 ?? "");
  const b = Buffer.from(expected);
  return fresh && a.length === b.length && crypto.timingSafeEqual(a, b);
}`;

const HEADERS: Array<[string, string]> = [
  ["X-CoinPag-Signature", "t=<hora>,v1=<assinatura>"],
  ["X-CoinPag-Event", "Nome do evento, como payment.approved"],
  ["X-CoinPag-Delivery", "ID da entrega, igual em todas as tentativas"],
  ["X-CoinPag-Timestamp", "Hora do envio em segundos"],
];

export function SignatureGuide({ flat = false }: { flat?: boolean } = {}) {
  const [open, setOpen] = useState(false);
  return (
    <section className={cn(flat ? "vzi-code !bg-transparent" : "vzi-panel")}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="sig-guide" className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
        <ShieldCheck aria-hidden className="h-[18px] w-[18px] shrink-0 text-[hsl(var(--vz-cyan))]" />
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-semibold text-foreground">Para quem programa: conferir a assinatura</span>
          <span className="block text-[12.5px] text-muted-foreground">Cada envio leva um HMAC-SHA256 feito com a chave do endpoint. Confira antes de confiar nos dados.</span>
        </span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none", open && "rotate-180")} />
      </button>
      {open && (
        <div id="sig-guide" className="vzi-in space-y-4 border-t border-border px-4 py-4">
          <dl className="vzi-params" aria-label="Cabeçalhos de cada chamada">
            {HEADERS.map(([k, v]) => <div key={k}><dt><b>{k}</b></dt><dd>{v}</dd></div>)}
          </dl>
          <Code code={VERIFY_SNIPPET} lang="js" label="Exemplo em Node.js" toast="Código copiado." head={<span>verificar.js · Node.js</span>} />
          <ul className="space-y-1.5 text-[12.5px] leading-snug text-muted-foreground">
            <li>Responda com status 2xx em até 10 segundos. Qualquer outra resposta conta como falha.</li>
            <li>Se falhar, tentamos de novo até 5 vezes, esperando {RETRY_PLAN}.</li>
            <li>Pode chegar o mesmo evento mais de uma vez. Use o ID da entrega para ignorar repetidos.</li>
            <li>Testes chegam com <code className="vzi-ic">"test": true</code> no corpo. Ignore esses no seu sistema de pedidos.</li>
          </ul>
          <Link to="/integracoes?tab=api#webhooks" className="vzi-link">Ver a documentação completa</Link>
        </div>
      )}
    </section>
  );
}
