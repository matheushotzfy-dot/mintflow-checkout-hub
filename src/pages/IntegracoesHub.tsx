/**
 * Integrações: a área de desenvolvedores (apps, webhooks, chaves de API e documentação).
 * A aba vive na URL (`?tab=`), então cada uma pode ser linkada, e o voltar do navegador funciona.
 * As abas daqui cobrem as mesmas telas do SectionTabs da casca, então a casca não repete a navegação nesta página.
 */
import { useSearchParams } from "react-router-dom";
import { BookOpenText, KeyRound, Plug, Webhook, type LucideIcon } from "lucide-react";
import { Seo } from "@/components/Seo";
import { parseIntegrationTab, type IntegrationTab } from "@/components/integrations/intMeta";
import "@/styles/vz-integracoes.css";
import Apps from "./vendas/Apps";
import Webhooks from "./vendas/Webhooks";
import Documentacao from "./vendas/Documentacao";
import ApiKeys from "./vendas/ApiKeys";

const PAGES: Record<IntegrationTab, React.FC> = { apps: Apps, webhooks: Webhooks, keys: ApiKeys, api: Documentacao };

const TABS: Array<{ id: IntegrationTab; label: string; Icon: LucideIcon }> = [
  { id: "apps", label: "Apps", Icon: Plug },
  { id: "webhooks", label: "Webhooks", Icon: Webhook },
  { id: "keys", label: "Chaves de API", Icon: KeyRound },
  { id: "api", label: "Documentação", Icon: BookOpenText },
];

export default function IntegracoesHub() {
  const [params, setParams] = useSearchParams();
  const tab = parseIntegrationTab(params.get("tab"));
  const Page = PAGES[tab];

  const go = (next: IntegrationTab) => setParams(next === "apps" ? {} : { tab: next }, { replace: true });

  return (
    <div className="vzi pb-6">
      <span className="vzi-aura" aria-hidden />
      <Seo title="Integrações | CoinPag" description="Webhooks, chaves de API, documentação e apps conectados." path="/integracoes" noindex />

      <header className="vzi-head">
        <div className="min-w-0">
          <p className="vzi-crumb" aria-hidden><b>coinpag</b><i />desenvolvedores</p>
          <h1 className="vzi-title">Integrações</h1>
          <p className="vzi-sub">Receba cada evento da sua conta por webhook, guarde as chaves da API Pix e conecte as ferramentas que você já usa.</p>
        </div>
        <dl className="vzi-readout" aria-label="Situação da API">
          <div>
            <dt>Webhooks</dt>
            <dd><span className="vzi-dot" data-tone="live" aria-hidden />Disponível</dd>
          </div>
          <div>
            <dt>API de cobranças Pix</dt>
            <dd><span className="vzi-dot" data-tone="soon" aria-hidden />Em breve</dd>
          </div>
        </dl>
      </header>

      <nav className="vzi-tabs" aria-label="Áreas de integrações">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} type="button" aria-current={tab === id ? "page" : undefined} onClick={() => go(id)}>
            <Icon aria-hidden />{label}
          </button>
        ))}
      </nav>

      <div className="mt-6 md:mt-7">
        <Page />
      </div>
    </div>
  );
}
