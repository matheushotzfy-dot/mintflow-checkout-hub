import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { CHARGE_REQUEST, CHARGE_RESPONSE } from "@/components/integrations/docs/docsData";
import { API_FACTS, AVAILABILITY, SPEC_STRIP, brl } from "./landingData";
import { CodeTabs } from "./Code";
import { Emblem } from "./Emblem";

/** O exemplo de resposta da prévia da API (mesmo texto da documentação). */
const RESPONSE = JSON.parse(CHARGE_RESPONSE).data as {
  id: string;
  status: string;
  amount_cents: number;
  pix: { copy_paste: string; expires_at: string };
};

/** Prévia da chamada de cobrança: requisição, resposta e o Pix que ela devolve. Nada aqui chama a rede. */
export function ChargePreview() {
  return (
    <div className="vzl-charge" aria-label="Prévia da API de cobranças Pix (em breve)" role="group">
      <CodeTabs
        label="Chamada de cobrança Pix"
        head={(
          <span className="vzl-endpoint">
            <b>POST</b>
            <span>/v1/pix/charges</span>
          </span>
        )}
        tabs={[
          { id: "req", label: "Requisição", lang: "bash", code: CHARGE_REQUEST },
          { id: "res", label: "Resposta", lang: "json", code: CHARGE_RESPONSE },
        ]}
      />
      <div className="vzl-pix">
        <div className="vzl-qr" aria-hidden="true">
          <QRCodeSVG value={RESPONSE.pix.copy_paste} size={112} level="M" bgColor="transparent" fgColor="currentColor" />
        </div>
        <dl className="vzl-pix-data">
          <div><dt>Status</dt><dd><span className="vzl-pill" data-tone="wait">{RESPONSE.status}</span></dd></div>
          <div><dt>Valor</dt><dd className="vzl-num">{brl(RESPONSE.amount_cents / 100)}</dd></div>
          <div className="vzl-pix-copy"><dt>Copia e cola</dt><dd><code>{RESPONSE.pix.copy_paste}</code></dd></div>
        </dl>
        <p className="vzl-tagline"><span className="vzl-soon">Prévia, em breve</span> Exemplo da documentação</p>
      </div>
    </div>
  );
}

export function Hero({ onSignup }: { onSignup: () => void }) {
  return (
    <section className="vzl-hero" aria-labelledby="vzl-h1">
      <div className="vzl-wrap vzl-hero-grid">
        <div className="vzl-hero-copy">
          <p className="vzl-kicker"><span className="vzl-live-dot" aria-hidden="true" />API Pix</p>
          <h1 id="vzl-h1" className="vzl-h1"><span>Pix por API,</span> <span>do QR Code ao saque</span></h1>
          <p className="vzl-lead">
            Crie a cobrança, entregue o QR Code e o copia e cola, receba a confirmação no seu servidor com assinatura
            HMAC e saque o saldo por Pix. Checkout e painel prontos para quando você não quiser programar.
          </p>
          <div className="vzl-actions">
            <button type="button" onClick={onSignup} className="vzl-btn vzl-btn-lg">Abrir conta<ArrowRight className="h-4 w-4" aria-hidden /></button>
            <Link to="/documentacao" className="vzl-btn vzl-btn-ghost vzl-btn-lg">Ler a documentação</Link>
          </div>
          <dl className="vzl-avail" aria-label="O que já está disponível">
            {AVAILABILITY.map((a) => (
              <div key={a.k} data-state={a.state}>
                <dt>{a.k}</dt>
                <dd><i aria-hidden="true" />{a.v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="vzl-hero-art"><Emblem /></div>
      </div>
      <div className="vzl-wrap">
        <dl className="vzl-spec" aria-label="Regras da integração">
          {SPEC_STRIP.map((s) => (
            <div key={s.k}>
              <dt>{s.k}</dt>
              <dd><b>{s.v}</b><span>{s.d}</span></dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/** A chamada de cobrança, logo abaixo do topo. É prévia: a API ainda não está aberta. */
export function ApiSection() {
  return (
    <section id="api" className="vzl-section vzl-api" aria-labelledby="api-t">
      <div className="vzl-wrap vzl-api-grid">
        <div>
          <header className="vzl-head">
            <p className="vzl-label">API Pix <span className="vzl-soon">Em breve</span></p>
            <h2 id="api-t" className="vzl-h2">Uma chamada, um Pix</h2>
            <p className="vzl-sub">
              Você manda o valor e os dados de quem paga e recebe o QR Code e o copia e cola para mostrar no seu app.
              A confirmação chega pelo webhook. A API ainda não está aberta: esta é a prévia da documentação.
            </p>
          </header>
          <dl className="vzl-kv vzl-kv-plain">
            {API_FACTS.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </div>
        <ChargePreview />
      </div>
    </section>
  );
}
