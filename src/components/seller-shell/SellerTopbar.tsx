import { Link, useLocation } from "react-router-dom";
import { Bell, ChevronDown, Eye, EyeOff, Moon, Search, Sun } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { CoinPagLogo } from "@/components/CoinPagLogo";
import { Money } from "@/components/home/Money";
import { useSignOut } from "@/hooks/useSignOut";
import { useTheme } from "@/hooks/useTheme";
import { useSupportUnread } from "@/hooks/useSupportUnread";
import { prefetchRoute } from "@/lib/routePrefetch";
import type { KycKey } from "@/components/account/accountMeta";
import { cn } from "@/lib/utils";
import { AccountMenuContent, accountMenuPanel } from "./AccountMenu";
import { firstNameOf, initialOf } from "./accountMenu";
import { SELLER_EXTRA, SELLER_NAV, activeLinkUrl, activeSection, isSectionActive } from "./navConfig";

export interface SellerTopbarProps {
  unread: number;
  onOpenNotifications: () => void;
  onOpenSearch: () => void;
  avatarUrl?: string | null;
  name?: string | null;
  email?: string | null;
  /** Situação da verificação, para o texto do menu. */
  kyc?: KycKey;
  kycApproved: boolean;
  /** Texto curto da situação da conta ("Em análise", "Reprovada"…). */
  kycLabel?: string;
  kycTone?: "ok" | "warn" | "alert";
  /** Saldo disponível do razão (mesma fonte do Início). */
  balance: number;
  hidden: boolean;
  onToggleHidden: () => void;
}

/** Nome da página para telas fora das seções (aparecem só na barra de baixo). */
const LOOSE_PAGES: Array<{ prefix: string; label: string }> = [
  { prefix: "/perfil", label: "Minha conta" },
  { prefix: "/suporte", label: "Suporte" },
  { prefix: "/premiacoes", label: "Premiações" },
];

/**
 * Navegação do painel no computador (a partir de 1024 px): duas barras finas no topo.
 * Em cima, a marca, as seções e as ferramentas da conta (busca, saldo, tema, avisos, conta).
 * Embaixo, as telas da seção aberta e os atalhos fixos (Premiações, Suporte).
 */
export function SellerTopbar(p: SellerTopbarProps) {
  const { pathname, search } = useLocation();
  const { theme, toggleTheme } = useTheme();
  const signOut = useSignOut();
  const supportUnread = useSupportUnread();
  const section = activeSection(pathname);
  const current = activeLinkUrl(pathname, search, section);
  const tone = p.kycApproved ? "ok" : p.kycTone ?? "warn";
  const label = p.kycApproved ? "Conta verificada" : p.kycLabel ?? "Verificação pendente";
  const loose = LOOSE_PAGES.find((l) => pathname.startsWith(l.prefix));

  return (
    <header className="vzs-top hidden shrink-0 lg:block">
      <div className="vzs-bar">
        <div className="vzs-wrap flex h-14 items-center gap-6">
          <Link to="/dashboard" className="vzs-brand" aria-label="CoinPag, início">
            <CoinPagLogo size={26} />
            <span className="vzs-word">CoinPag</span>
          </Link>

          <nav aria-label="Seções" className="flex h-full min-w-0 items-stretch">
            {SELLER_NAV.map((s) => {
              const active = isSectionActive(pathname, s);
              return (
                <Link
                  key={s.id}
                  to={s.url}
                  onMouseEnter={() => prefetchRoute(s.url.split("?")[0])}
                  aria-current={active ? "page" : undefined}
                  data-tech={s.tech || undefined}
                  className="vzs-sec"
                >
                  {s.tech && <s.icon aria-hidden className="vzs-sec-ico" strokeWidth={2.2} />}
                  {s.short ?? s.label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-1.5">
            <button type="button" onClick={p.onOpenSearch} className="vzs-find" aria-label="Buscar" aria-keyshortcuts="Control+K Meta+K" title="Buscar (Ctrl K)">
              <Search aria-hidden className="h-[15px] w-[15px]" />
              <span className="hidden xl:inline">Buscar</span>
              <kbd className="vzs-kbd hidden xl:inline-flex">Ctrl K</kbd>
            </button>

            {/* Saldo sempre à vista; o olho oculta valores em todas as telas. */}
            <div className="vzs-bal hidden xl:flex">
              <Link to="/financeiro/saques" title="Saldo disponível" aria-label="Saldo disponível. Ver saldo e saques" className="vzs-bal-link">
                <span className="vzs-mono-label">Saldo</span>
                <Money value={p.balance} hidden={p.hidden} className="text-[13.5px] font-semibold text-foreground" centsClassName="opacity-60" />
              </Link>
              <button type="button" onClick={p.onToggleHidden} aria-pressed={p.hidden} aria-label={p.hidden ? "Mostrar valores" : "Ocultar valores"} className="vzs-icon-btn !h-7 !w-7">
                {p.hidden ? <EyeOff className="h-[15px] w-[15px]" /> : <Eye className="h-[15px] w-[15px]" />}
              </button>
            </div>

            <button type="button" onClick={toggleTheme} className="vzs-icon-btn" aria-label={theme === "dark" ? "Usar tema claro" : "Usar tema escuro"}>
              {theme === "dark" ? <Sun className="h-[17px] w-[17px]" /> : <Moon className="h-[17px] w-[17px]" />}
            </button>
            <button type="button" onClick={p.onOpenNotifications} className="vzs-icon-btn" aria-label={p.unread > 0 ? `Notificações, ${p.unread} novas` : "Notificações"}>
              <Bell className="h-[17px] w-[17px]" />
              {p.unread > 0 && <span className="vzs-count">{p.unread > 9 ? "9+" : p.unread}</span>}
            </button>

            <DropdownMenu>
              <DropdownMenuTrigger className="vzs-me" aria-label={`Conta de ${firstNameOf(p.name)}. ${label}`}>
                <span className="relative">
                  <Avatar className="h-7 w-7">
                    <AvatarImage src={p.avatarUrl || undefined} className="object-cover" />
                    <AvatarFallback className="bg-accent text-[12px] font-semibold text-accent-foreground">{initialOf(p.name)}</AvatarFallback>
                  </Avatar>
                  <span aria-hidden className="vzs-me-dot" data-tone={tone} />
                </span>
                <span className="hidden max-w-[120px] truncate text-[13px] font-medium text-foreground xl:block">{firstNameOf(p.name)}</span>
                <ChevronDown aria-hidden className="h-3.5 w-3.5 text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={8} collisionPadding={12} className={accountMenuPanel}>
                <AccountMenuContent name={p.name} email={p.email} avatarUrl={p.avatarUrl} kyc={p.kyc ?? (p.kycApproved ? "approved" : "pending")} onSignOut={() => void signOut()} />
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      <div className="vzs-sub">
        <div className="vzs-wrap flex h-11 items-center gap-1">
          {section?.links ? (
            <nav aria-label={`Telas de ${section.label}`} className="flex min-w-0 items-center gap-0.5 overflow-x-auto [scrollbar-width:none]">
              <span className="vzs-crumb" aria-hidden>{section.label}</span>
              {section.links.map((l) =>
                l.soon ? (
                  <span key={l.url} className="vzs-tab" aria-disabled="true">{l.title}<span className="vzs-soon">em breve</span></span>
                ) : (
                  <Link key={l.url} to={l.url} onMouseEnter={() => prefetchRoute(l.url.split("?")[0])} aria-current={current === l.url ? "page" : undefined} className="vzs-tab">
                    {l.title}
                  </Link>
                ),
              )}
            </nav>
          ) : (
            <p className="vzs-crumb !pl-0">{section?.label === "Início" ? "Visão geral da conta" : loose?.label ?? section?.label ?? "Painel"}</p>
          )}

          <nav aria-label="Atalhos" className="ml-auto flex items-center gap-0.5">
            {SELLER_EXTRA.filter((e) => e.url !== "/perfil").map((e) => {
              const unread = e.url === "/suporte" ? supportUnread : 0;
              return (
                <Link key={e.url} to={e.url} onMouseEnter={() => prefetchRoute(e.url)} aria-current={pathname.startsWith(e.url) ? "page" : undefined} className="vzs-tab vzs-tab-quiet">
                  <e.icon aria-hidden className="h-[14px] w-[14px]" strokeWidth={2} />
                  {e.label}
                  {unread > 0 && (
                    <span aria-label={`${unread} ${unread === 1 ? "resposta nova" : "respostas novas"}`} className="vzs-badge">{unread}</span>
                  )}
                </Link>
              );
            })}
            <span aria-hidden className={cn("vzs-kyc ml-2", "hidden xl:inline-flex")} data-tone={tone}>{label}</span>
          </nav>
        </div>
      </div>
    </header>
  );
}
