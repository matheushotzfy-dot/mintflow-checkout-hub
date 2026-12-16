import { Plus } from "lucide-react";
import { PAYMENT_EVENT_EXAMPLE } from "./docs/docsData";
import { Code } from "./vzi";

const STEPS = [
  ["Cole a URL do seu servidor", "Precisa ser https e aberta pela internet. Escolha os eventos que quer receber."],
  ["Guarde a chave de assinatura", "Ela começa com whsec_ e aparece inteira uma única vez."],
  ["Envie um teste", "Veja aqui mesmo o que o seu servidor recebeu e o que ele respondeu."],
] as const;

/** Primeiro uso: mostra o que vai chegar (o evento real) em vez de uma tela vazia com um ícone. */
export function WebhookWelcome({ onCreate }: { onCreate: () => void }) {
  return (
    <section className="vzi-panel">
      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)]">
        <div className="p-6 sm:p-8">
          <span className="vzi-label vzi-mono">nenhum endpoint ainda</span>
          <h2 className="mt-2 text-[22px] font-semibold leading-tight tracking-[-0.02em] text-foreground">Receba cada venda no seu sistema</h2>
          <p className="mt-2 max-w-[50ch] text-[13.5px] leading-relaxed text-muted-foreground">
            A cada pagamento, reembolso ou saque, enviamos um POST assinado para a URL que você cadastrar, e tentamos de novo se ela não responder. Serve para o seu servidor, Zapier, Make ou n8n.
          </p>
          <ol className="vzi-steps-doc mt-6">
            {STEPS.map(([t, b], i) => (
              <li key={t}><span aria-hidden>{i + 1}</span><div><p>{t}</p><div>{b}</div></div></li>
            ))}
          </ol>
          <button type="button" className="vzi-btn mt-2" data-v="primary" onClick={onCreate}><Plus strokeWidth={2.4} />Criar endpoint</button>
        </div>
        <div className="min-w-0 border-t border-border bg-muted/20 p-5 sm:p-6 lg:border-l lg:border-t-0">
          <p className="vzi-label vzi-mono mb-3">assim chega um pagamento aprovado</p>
          <Code code={PAYMENT_EVENT_EXAMPLE} lang="json" label="Exemplo de evento payment.approved" head={<span><span className="vzi-method mr-2" data-m="POST">POST</span>payment.approved</span>} maxHeight={380} />
        </div>
      </div>
    </section>
  );
}
