import { Link } from "react-router-dom";
import { BookOpenText, ChevronRight, KeyRound, Puzzle, Webhook, type LucideIcon } from "lucide-react";

const ROWS: Array<{ to: string; title: string; desc: string; icon: LucideIcon }> = [
  { to: "/integracoes?tab=keys", title: "Credenciais de API", desc: "Crie, pause e revogue chaves", icon: KeyRound },
  { to: "/integracoes?tab=webhooks", title: "Webhooks", desc: "Eventos de venda e saque no seu servidor", icon: Webhook },
  { to: "/integracoes?tab=api", title: "Documentação", desc: "Eventos, assinatura e exemplos", icon: BookOpenText },
  { to: "/integracoes?tab=apps", title: "Apps", desc: "Conecte as suas ferramentas", icon: Puzzle },
];

/**
 * Atalhos para quem integra. Só afirma o que existe: os webhooks assinados (cabeçalhos `X-VetzPay-*`)
 * e as chaves; a API pública de cobranças ainda não está aberta, então aparece como "em breve".
 */
export function DevShortcuts() {
  return (
    <section className="vzs-h-panel" aria-label="Desenvolvedores">
      <header className="vzs-h-head">
        <h2 className="vzs-h-h2">Desenvolvedores</h2>
        <span className="vzs-h-tag">API Pix em breve</span>
      </header>
      <nav aria-label="Atalhos de integração">
        {ROWS.map((r) => (
          <Link key={r.to} to={r.to} className="vzs-h-dev-row group">
            <span className="vzs-glyph" data-size="sm" data-tone="tech"><r.icon /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-medium text-foreground">{r.title}</span>
              <span className="block truncate text-[12.5px] text-muted-foreground">{r.desc}</span>
            </span>
            <ChevronRight aria-hidden className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
        ))}
      </nav>
      <div className="border-t border-border p-[18px] sm:p-5">
        <p className="vzs-mono-label mb-2">como um webhook chega</p>
        <pre className="vzs-h-code" aria-label="Exemplo de cabeçalhos e corpo de um webhook"><span className="k">X-VetzPay-Event</span>: <span className="s">payment.approved</span>{"\n"}<span className="k">X-VetzPay-Signature</span>: t=…,v1=…{"\n"}{"{ "}<span className="s">"event"</span>: "payment.approved", <span className="s">"data"</span>: {"{ … } }"}</pre>
      </div>
    </section>
  );
}
