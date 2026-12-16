import { Link, useLocation } from "react-router-dom";
import { SELLER_NAV, activeLinkUrl } from "@/components/seller-shell/navConfig";

/**
 * Abas da seção atual (Vendas, Financeiro…). No computador (a partir de 1024 px) esse papel é da barra da seção,
 * logo abaixo da barra do topo; no celular e no tablet a navegação entre as telas da seção vive aqui.
 */
export function SectionTabs({ section }: { section: string }) {
  const { pathname, search } = useLocation();
  const nav = SELLER_NAV.find((s) => s.id === section);
  if (!nav?.links) return null;
  const current = activeLinkUrl(pathname, search, nav);
  return (
    <nav aria-label={nav.label} className="vzs-stabs -mx-1 flex gap-0.5 overflow-x-auto px-1 scrollbar-none lg:hidden">
      {nav.links.map((l) =>
        l.soon ? (
          <span key={l.url} className="vzs-stab" aria-disabled="true">
            {l.title}
            <span className="vzs-soon">em breve</span>
          </span>
        ) : (
          <Link key={l.url} to={l.url} className="vzs-stab" aria-current={current === l.url ? "page" : undefined}>{l.title}</Link>
        ),
      )}
    </nav>
  );
}
