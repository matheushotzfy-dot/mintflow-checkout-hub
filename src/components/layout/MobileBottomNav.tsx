import { useSupportUnread } from "@/hooks/useSupportUnread";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, Receipt, Package, Wallet, MoreHorizontal,
  Trophy, Ticket, Percent, User, LogOut, X, Code2,
  MessageSquare, ChevronRight, QrCode,
  type LucideIcon,
} from "lucide-react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { prefetchRoute } from "@/lib/routePrefetch";

import { useSignOut } from "@/hooks/useSignOut";
import { mobileTabActive as tabActive } from "@/components/seller-shell/navConfig";

const tabs = [
  { label: "Início", icon: LayoutDashboard, path: "/dashboard" },
  { label: "Vendas", icon: Receipt, path: "/vendas" },
  { label: "Cobrar", icon: QrCode, path: "/vendas/link-pagamento" },
  { label: "Saldo", icon: Wallet, path: "/financeiro/saques" },
  { label: "Mais", icon: MoreHorizontal, path: "__more__" },
];

const moreGroups: Array<{
  label: string;
  items: Array<{ title: string; subtitle?: string; url: string; icon: LucideIcon; tech?: boolean }>;
}> = [
  {
    label: "Operação",
    items: [
      { title: "API e integrações", subtitle: "Chaves de API, webhooks e apps", url: "/integracoes?tab=keys", icon: Code2, tech: true },
      { title: "Produtos", subtitle: "Catálogo e checkouts", url: "/vendas/produtos", icon: Package },
      { title: "Marketing", subtitle: "Cupons, afiliados e coproduções", url: "/vendas/cupons", icon: Ticket },
      { title: "Taxas", subtitle: "Seu plano de tarifas", url: "/financeiro/taxas", icon: Percent },
    ],
  },
  {
    label: "Conta",
    items: [
      { title: "Minha conta", subtitle: "Dados, verificação e segurança", url: "/perfil", icon: User },
      { title: "Premiações", subtitle: "Suas peças e metas", url: "/premiacoes", icon: Trophy },
    ],
  },
  {
    label: "Suporte",
    items: [
      { title: "Suporte", subtitle: "Chamados e central de ajuda", url: "/suporte", icon: MessageSquare },
    ],
  },
];

export function MobileBottomNav() {
  const location = useLocation();
  const moreSectionActive = !tabs.some((t) => t.path !== "__more__" && tabActive(location.pathname, t.path));
  const navigate = useNavigate();
  const [moreOpen, setMoreOpen] = useState(false);
  const supportUnread = useSupportUnread();

  // Lock body scroll when sheet is open
  useEffect(() => {
    if (moreOpen) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => { document.body.style.overflow = prev; };
    }
  }, [moreOpen]);

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMoreOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  const signOut = useSignOut();
  const handleLogout = async () => {
    setMoreOpen(false);
    await signOut();
  };

  return (
    <>
      {/* Folha "Mais": lista em grupos, um só desenho de ícone, rótulos discretos (sem maiúsculas). */}
      {moreOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div className="absolute inset-0 bg-foreground/45 animate-in fade-in duration-200" onClick={() => setMoreOpen(false)} />
          <div
            role="dialog" aria-modal="true" aria-label="Mais opções do painel"
            className="vzs-more absolute bottom-0 left-0 right-0 max-h-[88dvh] overflow-y-auto overscroll-contain pb-[max(env(safe-area-inset-bottom,0px),12px)] animate-slide-up"
          >
            <div className="vzs-more-head sticky top-0 z-10 px-4 pb-2 pt-2">
              <div aria-hidden className="mx-auto h-1 w-9 rounded-full bg-foreground/15" />
              <div className="mt-2.5 flex items-center justify-between">
                <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-foreground">Mais</h2>
                <button type="button" onClick={() => setMoreOpen(false)} aria-label="Fechar" autoFocus className="vzs-icon-btn">
                  <X className="h-[18px] w-[18px]" />
                </button>
              </div>
            </div>

            <div className="px-2 pb-1">
              {moreGroups.map((group) => (
                <section key={group.label} aria-label={group.label} className="mt-2 first:mt-0">
                  <p className="vzs-mono-label px-3 pb-1 pt-2">{group.label}</p>
                  <ul>
                    {group.items.map((item) => {
                      const isActive = location.pathname === item.url.split("?")[0] || location.pathname.startsWith(item.url.split("?")[0] + "/");
                      return (
                        <li key={item.url}>
                          <NavLink
                            to={item.url}
                            onTouchStart={() => prefetchRoute(item.url.split("?")[0])}
                            onClick={() => setMoreOpen(false)}
                            aria-current={isActive ? "page" : undefined}
                            className="vzs-more-row"
                          >
                            <span aria-hidden className="vzs-tile" data-tech={item.tech || undefined}>
                              <item.icon className="h-[17px] w-[17px]" strokeWidth={2} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[14.5px] font-medium text-foreground">{item.title}</span>
                              {item.subtitle && <span className="block truncate text-[12.5px] text-muted-foreground">{item.subtitle}</span>}
                            </span>
                            {item.url === "/suporte" && supportUnread > 0 && (
                              <span aria-label={`${supportUnread} ${supportUnread === 1 ? "resposta nova" : "respostas novas"}`} className="vzs-badge">{supportUnread}</span>
                            )}
                            <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground/60" />
                          </NavLink>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}

              <div className="vzs-more-foot mx-1 mt-2 pt-2">
                <button type="button" onClick={handleLogout} className="vzs-more-row w-full text-left text-destructive">
                  <span aria-hidden className="vzs-tile" data-tone="danger"><LogOut className="h-[17px] w-[17px]" /></span>
                  <span className="text-[14.5px] font-medium">Sair da conta</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Barra de baixo: cinco destinos, o ativo marcado por um traço violeta em cima. */}
      <nav aria-label="Navegação principal" className="vzs-dock fixed bottom-0 left-0 right-0 z-50 lg:hidden">
        <div className="flex items-stretch px-1 pb-[max(env(safe-area-inset-bottom,0px),4px)]">
          {tabs.map((tab) => {
            const isMore = tab.path === "__more__";
            const isActive = isMore ? moreOpen || (!moreOpen && moreSectionActive) : !moreOpen && tabActive(location.pathname, tab.path);
            if (tab.path === "/vendas/link-pagamento") {
              return (
                <button
                  key={tab.path}
                  onClick={() => { setMoreOpen(false); navigate(tab.path); }}
                  className="vzs-dock-item"
                  data-active={isActive || undefined}
                  aria-label="Cobrar com Pix ou cartão"
                >
                  <span className="vzs-dock-cta"><tab.icon className="h-[18px] w-[18px]" strokeWidth={2.2} /></span>
                  <span className="vzs-dock-label">{tab.label}</span>
                </button>
              );
            }
            return (
              <button
                key={tab.path}
                onClick={() => {
                  if (isMore) { setMoreOpen(!moreOpen); }
                  else { setMoreOpen(false); navigate(tab.path); }
                }}
                aria-current={!isMore && isActive ? "page" : undefined}
                aria-expanded={isMore ? moreOpen : undefined}
                data-active={isActive || undefined}
                className="vzs-dock-item"
              >
                <span className="relative">
                  <tab.icon className="h-[20px] w-[20px]" strokeWidth={isActive ? 2.2 : 1.8} />
                  {isMore && supportUnread > 0 && <span aria-hidden className="vzs-dock-dot" />}
                </span>
                <span className="vzs-dock-label">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
