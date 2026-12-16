import { useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { openCookieSettings } from "@/components/CookieConsent";
import { COMPANY, FAQ, NAV_LINKS, hasCompany } from "./landingData";
import { Wordmark } from "./SiteNav";

export { FAQ };

export function FaqSection() {
  return (
    <section id="duvidas" className="vzl-section" aria-labelledby="duvidas-t">
      <div className="vzl-wrap vzl-faq-grid">
        <header className="vzl-head">
          <p className="vzl-label">Dúvidas</p>
          <h2 id="duvidas-t" className="vzl-h2">Perguntas frequentes</h2>
          <p className="vzl-sub">O que não estiver aqui, a equipe responde por chamado, dentro do painel.</p>
        </header>
        <div className="vzl-faq">
          {FAQ.map((f, i) => (
            <details key={f.q} name="vzl-faq" open={i === 0}>
              <summary>{f.q}<i aria-hidden /></summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Closing({ onSignup }: { onSignup: () => void }) {
  return (
    <section id="comecar" className="vzl-section vzl-closing-wrap" aria-labelledby="comecar-t">
      <div className="vzl-wrap">
        <div className="vzl-closing">
          <div>
            <h2 id="comecar-t" className="vzl-h2">Abra a conta e ligue o primeiro webhook</h2>
            <p className="vzl-sub">
              O cadastro é grátis. Criar produto e sacar dependem da verificação de identidade, e cada produto novo passa
              por uma revisão antes de o checkout aceitar pagamentos.
            </p>
          </div>
          <div className="vzl-actions">
            <button type="button" onClick={onSignup} className="vzl-btn vzl-btn-lg">Abrir conta<ArrowRight className="h-4 w-4" aria-hidden /></button>
            <Link to="/documentacao" className="vzl-btn vzl-btn-ghost vzl-btn-lg">Documentação</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Rodapé. `onPage` usa as âncoras da landing; nas outras páginas os links voltam para a landing. */
export function SiteFooter({ onPage = false }: { onPage?: boolean }) {
  const year = new Date().getFullYear();
  return (
    <footer className="vzl-foot">
      <div className="vzl-wrap">
        <div className="vzl-foot-grid">
          <div className="vzl-foot-brand">
            {onPage ? <a href="#topo" aria-label="VetzPay, voltar ao topo"><Wordmark /></a> : <Link to="/" aria-label="VetzPay, página inicial"><Wordmark /></Link>}
            <p>API Pix, checkout e painel para receber e sacar por Pix.</p>
          </div>
          <nav aria-label="Produto">
            <p>Produto</p>
            {NAV_LINKS.map((l) => (onPage ? <a key={l.href} href={l.href}>{l.label}</a> : <Link key={l.href} to={`/${l.href}`}>{l.label}</Link>))}
          </nav>
          <nav aria-label="Desenvolvedores">
            <p>Desenvolvedores</p>
            <Link to="/documentacao">Documentação</Link>
            <Link to="/status">Status</Link>
            <Link to="/auth">Entrar no painel</Link>
          </nav>
          <nav aria-label="Legal">
            <p>Legal</p>
            <Link to="/termos-de-uso">Termos de uso</Link>
            <Link to="/politica-de-privacidade">Política de privacidade</Link>
            <button type="button" className="vzl-foot-btn" onClick={openCookieSettings}>Preferências de cookies</button>
          </nav>
        </div>
        <p className="vzl-foot-legal">
          <span>© {year} VetzPay.</span>
          {hasCompany() && <span>{COMPANY.legalName}, CNPJ {COMPANY.cnpj}{COMPANY.city ? `, ${COMPANY.city}` : ""}.</span>}
        </p>
      </div>
    </footer>
  );
}

/**
 * Páginas públicas são sempre escuras. A classe vai no <html> enquanto a página está montada,
 * para o aviso de cookies e os toasts (em portal) herdarem os mesmos tokens.
 */
export function usePublicDark(extra: string[] = []) {
  const key = extra.join(" ");
  useEffect(() => {
    const root = document.documentElement;
    const names = ["vp-noir", "vx-scroll", ...extra];
    const had = names.filter((n) => root.classList.contains(n));
    root.classList.add(...names);
    return () => names.forEach((n) => { if (!had.includes(n)) root.classList.remove(n); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

/** Casca das páginas públicas (status, 404, termos, privacidade): barra simples + conteúdo + rodapé. */
export function PublicShell({ children, aside, wide = false }: { children: ReactNode; aside?: ReactNode; wide?: boolean }) {
  usePublicDark();
  return (
    <div className="vzl vzl-page min-h-dvh">
      <header className="vzl-nav" data-scrolled="">
        <a href="#conteudo" className="vzl-skip">Pular para o conteúdo</a>
        <div className="vzl-wrap vzl-nav-row">
          <Link to="/" className="vzl-nav-home" aria-label="VetzPay, página inicial"><Wordmark /></Link>
          <nav className="vzl-nav-links vzl-nav-links-always" aria-label="Páginas">
            <Link to="/documentacao">Documentação</Link>
            <Link to="/status">Status</Link>
          </nav>
          <div className="vzl-nav-end">
            {aside}
            <Link to="/auth" className="vzl-btn vzl-btn-sm vzl-btn-ghost">Entrar</Link>
          </div>
        </div>
      </header>
      <main id="conteudo" tabIndex={-1} className={wide ? "vzl-page-main vzl-page-main-wide" : "vzl-page-main"}>{children}</main>
      <SiteFooter />
    </div>
  );
}
