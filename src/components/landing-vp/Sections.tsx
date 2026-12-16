import { Link } from "react-router-dom";
import { ArrowUpRight, Check } from "lucide-react";
import { EVENT_GROUPS } from "@/components/integrations/webhookMeta";
import { VERIFY_SNIPPET } from "@/components/integrations/SignatureGuide";
import { QRCodeSVG } from "qrcode.react";
import { CHARGE_RESPONSE, PAYMENT_EVENT_EXAMPLE, PHP_RECEIVER, PYTHON_RECEIVER, WEBHOOK_HEADERS } from "@/components/integrations/docs/docsData";
import { CHECKOUT_FACTS, DELIVERY_FACTS, EVENT_COUNT, EXAMPLE, FLOW_LOG, KEY_FACTS, PANEL_FACTS, PIX_FLOW, SECURITY_POINTS, brl } from "./landingData";
import { CodeTabs } from "./Code";

/** O código de conferência mostrado na landing é o mesmo da documentação e da tela de webhooks. */
export const LANDING_VERIFY = VERIFY_SNIPPET;

function SectionHead({ id, label, title, children }: { id: string; label: string; title: string; children?: React.ReactNode }) {
  return (
    <header className="vzl-head">
      <p className="vzl-label">{label}</p>
      <h2 id={id} className="vzl-h2">{title}</h2>
      {children && <p className="vzl-sub">{children}</p>}
    </header>
  );
}

export function FlowSection() {
  return (
    <section id="fluxo" className="vzl-section" aria-labelledby="fluxo-t">
      <div className="vzl-wrap">
        <SectionHead id="fluxo-t" label="Fluxo" title="Do QR Code ao saque">
          Cinco passos, cada um com o evento que o seu sistema recebe. O dinheiro e os avisos seguem o mesmo caminho.
        </SectionHead>
        <ol className="vzl-flow">
          {PIX_FLOW.map((s) => (
            <li key={s.n}>
              <span className="vzl-flow-n">{s.n}</span>
              <h3>{s.t}</h3>
              <p>{s.d}</p>
              <code className="vzl-chip">{s.tag}</code>
            </li>
          ))}
        </ol>
        <div className="vzl-log" role="group" aria-label="Registro de exemplo">
          <p className="vzl-log-head"><span>Registro</span><span className="vzl-tag">Exemplo</span></p>
          <ul>
            {FLOW_LOG.map((l, i) => (
              <li key={i}>
                <time>{l.at}</time>
                <code data-ev={l.ev}>{l.ev}</code>
                <span>{l.note}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function WebhooksSection() {
  return (
    <section id="webhooks" className="vzl-section" aria-labelledby="webhooks-t">
      <div className="vzl-wrap">
        <SectionHead id="webhooks-t" label="Webhooks" title="Eventos assinados no seu servidor">
          Cada evento chega por POST com o corpo em JSON e quatro cabeçalhos. Confira a assinatura antes de confiar nos dados.
        </SectionHead>
        <div className="vzl-hooks">
          <div className="vzl-hooks-side">
            <h3 className="vzl-h3">Cabeçalhos</h3>
            <dl className="vzl-kv">
              {WEBHOOK_HEADERS.map(([k, v]) => (
                <div key={k}><dt><code>{k}</code></dt><dd>{v}</dd></div>
              ))}
            </dl>
            <h3 className="vzl-h3">Entrega</h3>
            <dl className="vzl-kv vzl-kv-plain">
              {DELIVERY_FACTS.map(([k, v]) => (
                <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
              ))}
            </dl>
          </div>
          <div className="vzl-hooks-code">
            <CodeTabs
              label="Webhook de exemplo"
              head={<span className="vzl-tag">Exemplo</span>}
              tabs={[
                { id: "payload", label: "Payload", lang: "json", code: PAYMENT_EVENT_EXAMPLE },
                { id: "node", label: "Node.js", lang: "js", code: LANDING_VERIFY },
                { id: "py", label: "Python", lang: "py", code: PYTHON_RECEIVER },
                { id: "php", label: "PHP", lang: "php", code: PHP_RECEIVER },
              ]}
            />
            <Link to="/documentacao" className="vzl-more">Ler a documentação<ArrowUpRight className="h-4 w-4" aria-hidden /></Link>
          </div>
        </div>

        <div className="vzl-events">
          <h3 className="vzl-h3">{EVENT_COUNT} eventos</h3>
          <div className="vzl-events-grid">
            {EVENT_GROUPS.map((g) => (
              <div key={g.label}>
                <p className="vzl-label">{g.label}</p>
                <ul>
                  {g.events.map((e) => (
                    <li key={e.key}>
                      <code>{e.key}</code>
                      <span>{e.label}</span>
                      <small>{e.hint}</small>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function CheckoutMock() {
  return (
    <div className="vzl-mock" aria-hidden="true">
      <div className="vzl-mock-top">
        <span>{EXAMPLE.product}</span>
        <b className="vzl-num">{brl(EXAMPLE.amount)}</b>
      </div>
      <div className="vzl-mock-methods">
        <span data-on="">Pix</span><span>Cartão</span><span>Boleto</span>
      </div>
      <div className="vzl-mock-pix">
        <div className="vzl-mock-qr"><QRCodeSVG value={JSON.parse(CHARGE_RESPONSE).data.pix.copy_paste} size={66} bgColor="transparent" fgColor="currentColor" /></div>
        <div>
          <p>Escaneie o QR Code ou copie o código</p>
          <span className="vzl-mock-btn">Copiar código Pix</span>
        </div>
      </div>
    </div>
  );
}

function LedgerMock() {
  const rows: Array<[string, string, string]> = [
    ["Venda aprovada · Pix", EXAMPLE.buyer, `+ ${brl(EXAMPLE.amount)}`],
    ["Taxa da venda", "Pix", `− ${brl(EXAMPLE.amount - EXAMPLE.net)}`],
    ["Saque por Pix", "Chave cadastrada", `− ${brl(EXAMPLE.payout)}`],
  ];
  return (
    <div className="vzl-mock" aria-hidden="true">
      <div className="vzl-mock-top"><span>Extrato</span><b>Hoje</b></div>
      <ul className="vzl-ledger">
        {rows.map(([t, s, v]) => (
          <li key={t}>
            <span><b>{t}</b><small>{s}</small></span>
            <span className="vzl-num" data-in={v.startsWith("+") ? "" : undefined}>{v}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ProductSection() {
  return (
    <section id="produto" className="vzl-section" aria-labelledby="produto-t">
      <div className="vzl-wrap">
        <SectionHead id="produto-t" label="Sem programar" title="Checkout e painel na mesma conta">
          A API é uma camada. Por baixo, a mesma conta tem página de pagamento pronta e o painel onde o dinheiro aparece.
        </SectionHead>
        <div className="vzl-layers">
          <article className="vzl-layer">
            <div className="vzl-layer-head">
              <h3 className="vzl-h3">Checkout pronto</h3>
              <span className="vzl-tag">Exemplo</span>
            </div>
            <CheckoutMock />
            <ul className="vzl-checks">
              {CHECKOUT_FACTS.map((f) => <li key={f}><Check className="h-4 w-4" aria-hidden />{f}</li>)}
            </ul>
          </article>
          <article className="vzl-layer">
            <div className="vzl-layer-head">
              <h3 className="vzl-h3">Painel</h3>
              <span className="vzl-tag">Exemplo</span>
            </div>
            <LedgerMock />
            <ul className="vzl-checks">
              {PANEL_FACTS.map((f) => <li key={f}><Check className="h-4 w-4" aria-hidden />{f}</li>)}
            </ul>
          </article>
        </div>
      </div>
    </section>
  );
}

export function SecuritySection() {
  return (
    <section id="seguranca" className="vzl-section" aria-labelledby="seguranca-t">
      <div className="vzl-wrap">
        <SectionHead id="seguranca-t" label="Segurança" title="Controles que você confere no painel">
          Cada item diz onde ele aparece. Nada aqui depende de acreditar na página.
        </SectionHead>
        <div className="vzl-sec">
          <ul className="vzl-sec-grid" aria-label="Controles de segurança">
            {SECURITY_POINTS.map((p) => (
              <li key={p.t}>
                <h3>{p.t}</h3>
                <p>{p.d}</p>
                <code>{p.where}</code>
              </li>
            ))}
          </ul>
          <aside className="vzl-keys" aria-labelledby="chaves-t">
            <h3 id="chaves-t" className="vzl-h3">Chaves de API</h3>
            <dl className="vzl-kv vzl-kv-plain">
              {KEY_FACTS.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
            <p className="vzl-note">
              As chaves já são criadas em Integrações. Elas passam a autenticar quando a API de cobranças abrir.
            </p>
          </aside>
        </div>
      </div>
    </section>
  );
}
