import { Link } from "react-router-dom";
import { Seo } from "@/components/Seo";
import { SiteFooter, usePublicDark } from "@/components/landing-vp/Footer";
import { Wordmark } from "@/components/landing-vp/SiteNav";
import "@/styles/vz-landing.css";
import Documentacao from "./vendas/Documentacao";

/**
 * Documentação pública da API (/documentacao). Fica fora do painel, sem login, para poder ser enviada a quem vai
 * integrar. Casca escura da landing (barra e rodapé `.vzl`); o miolo é a mesma página da aba Integrações, que
 * usa o kit do seller: por isso o <html> ganha `vp-seller` além do `vp-noir` enquanto a página está montada,
 * e o miolo fica FORA do `.vzl` (os resets da landing não podem tocar nele).
 */
export default function DocumentacaoPublica() {
  usePublicDark(["vp-seller"]);
  return (
    <div className="vzl-docs min-h-screen bg-background text-foreground">
      <Seo
        title="Documentação da API | VetzPay"
        description="Como receber vendas e saques por webhook assinado com HMAC-SHA256 na VetzPay, e a prévia da API de cobranças Pix."
        path="/documentacao"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "TechArticle",
          headline: "Documentação da API VetzPay",
          description: "Webhooks assinados, chaves de API e a prévia da API de cobranças Pix.",
          inLanguage: "pt-BR",
          publisher: { "@type": "Organization", name: "VetzPay" },
        }}
      />

      <div className="vzl vzl-contents">
        <header className="vzl-nav" data-scrolled="">
          <a href="#conteudo" className="vzl-skip">Pular para o conteúdo</a>
          <div className="vzl-wrap vzl-nav-row">
            <Link to="/" className="vzl-nav-home" aria-label="VetzPay, página inicial"><Wordmark /></Link>
            <span className="vzl-docs-crumb" aria-hidden="true">/</span>
            <span className="vzl-docs-name">Documentação</span>
            <div className="vzl-nav-end">
              <Link to="/status" className="vzl-btn vzl-btn-text vzl-hide-sm">Status</Link>
              <Link to="/integracoes?tab=webhooks" className="vzl-btn vzl-btn-sm">Configurar webhooks</Link>
            </div>
          </div>
        </header>
      </div>

      <main id="conteudo" tabIndex={-1} className="vp-seller-shell vp-stage vzl-docs-main">
        <Documentacao standalone />
      </main>

      <div className="vzl"><SiteFooter /></div>
    </div>
  );
}
