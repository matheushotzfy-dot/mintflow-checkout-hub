import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { Handshake, Megaphone, TicketPercent, type LucideIcon } from "lucide-react";
import "@/styles/vz-integracoes.css";

const LINKS: Array<{ to: string; label: string; Icon: LucideIcon }> = [
  { to: "/vendas/cupons", label: "Cupons", Icon: TicketPercent },
  { to: "/vendas/afiliados", label: "Afiliados", Icon: Megaphone },
  { to: "/vendas/coproducoes", label: "Coproduções", Icon: Handshake },
];

/**
 * Cabeçalho das telas de Marketing: trilha, título, o que a tela faz, ações e as três telas da seção em abas.
 * As abas cobrem a navegação da seção em qualquer largura (no lugar do SectionTabs da casca).
 */
export function MarketingHead({ title, text, actions }: { title: string; text: ReactNode; actions?: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <>
      <header className="vzi-head">
        <div className="min-w-0">
          <p className="vzi-crumb" aria-hidden><b>coinpag</b><i />marketing</p>
          <h1 className="vzi-title">{title}</h1>
          <p className="vzi-sub">{text}</p>
        </div>
        {actions && <div className="vzi-bar-actions">{actions}</div>}
      </header>
      <nav className="vzi-tabs" aria-label="Telas de marketing">
        {LINKS.map(({ to, label, Icon }) => (
          <Link key={to} to={to} aria-current={pathname === to ? "page" : undefined}><Icon aria-hidden />{label}</Link>
        ))}
      </nav>
    </>
  );
}
