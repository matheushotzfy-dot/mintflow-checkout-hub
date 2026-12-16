/**
 * LandingPage — página pública da VetzPay, foco em API Pix para quem integra.
 * Sempre escura, independente do tema da conta (tokens próprios em `.vzl`, CSS em `src/styles/vz-landing.css`).
 * Apresentacional: sem consultas ao banco. A API de cobranças aparece como prévia "em breve"; webhooks são reais.
 */
import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Seo } from "@/components/Seo";
import "@/styles/vz-landing.css";
import { SiteNav } from "@/components/landing-vp/SiteNav";
import { ApiSection, Hero } from "@/components/landing-vp/Hero";
import { FlowSection, ProductSection, SecuritySection, WebhooksSection } from "@/components/landing-vp/Sections";
import { Closing, FAQ, FaqSection, SiteFooter, usePublicDark } from "@/components/landing-vp/Footer";

const FAQ_JSONLD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map((item) => ({ "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a } })),
};

export default function LandingPage() {
  const navigate = useNavigate();
  usePublicDark();

  const goSignup = useCallback(() => navigate("/auth?mode=signup"), [navigate]);
  const goLogin = useCallback(() => navigate("/auth"), [navigate]);

  return (
    <div id="topo" className="vzl vzl-landing min-h-dvh">
      <Seo
        title="VetzPay: API Pix e gateway de pagamentos"
        description="Pix por API, do QR Code ao saque: webhooks assinados com HMAC, checkout pronto e saque por Pix. A API de cobranças está em breve. Sem mensalidade."
        path="/"
        jsonLd={FAQ_JSONLD}
      />
      <SiteNav onLogin={goLogin} onSignup={goSignup} />
      <main id="conteudo" tabIndex={-1}>
        <Hero onSignup={goSignup} />
        <ApiSection />
        <FlowSection />
        <WebhooksSection />
        <ProductSection />
        <SecuritySection />
        <FaqSection />
        <Closing onSignup={goSignup} />
      </main>
      <SiteFooter onPage />
    </div>
  );
}
