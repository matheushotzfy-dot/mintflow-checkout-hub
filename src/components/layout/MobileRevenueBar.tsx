import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Bell, Moon, Search, Sun } from "lucide-react";
import { useTheme } from "@/hooks/useTheme";
import { useProfile } from "@/hooks/useProfile";
import { usePrivacyMode } from "@/hooks/usePrivacyMode";
import { useLedgerBalance } from "@/hooks/useQueryData";
import { NotificationPanel, useNotificationCount } from "@/components/NotificationPanel";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AccountMenuContent, accountMenuPanel } from "@/components/seller-shell/AccountMenu";
import { initialOf } from "@/components/seller-shell/accountMenu";
import { useKycStatus } from "@/hooks/useKycStatus";
import { useSignOut } from "@/hooks/useSignOut";
import type { KycKey } from "@/components/account/accountMeta";
import { GlobalSearchDialog } from "./GlobalSearchDialog";
import { VetzPayLogo } from "@/components/VetzPayLogo";
import { Money } from "@/components/home/Money";
import { activeSection } from "@/components/seller-shell/navConfig";

/** Barra superior do celular e tablet (abaixo de 1024 px): marca, seção atual, saldo, busca, avisos e conta (o tema fica no menu). */
export function MobileRevenueBar() {
  const { theme, toggleTheme } = useTheme();
  const { profile } = useProfile();
  const kyc = useKycStatus();
  const signOut = useSignOut();
  const unreadCount = useNotificationCount();
  const { hidden } = usePrivacyMode();
  const { data: balance = 0 } = useLedgerBalance();
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const { pathname } = useLocation();
  const here = activeSection(pathname);

  return (
    <>
      <div className="vzs-mtop relative z-20 lg:hidden">
        <div className="flex h-14 items-center gap-1.5 px-4">
          <Link to="/dashboard" className="flex shrink-0 items-center gap-2" aria-label="Início">
            <VetzPayLogo size={26} />
          </Link>
          <span aria-hidden className="vzs-mtop-sep" />
          <span className="min-w-0 truncate text-[14px] font-semibold tracking-[-0.01em] text-foreground">{here?.short ?? here?.label ?? "CoinPag"}</span>

          <div className="flex-1" />

          <Link to="/financeiro/saques" aria-label="Saldo disponível" className="vzs-mbal hidden min-[400px]:flex">
            <Money value={balance} hidden={hidden} className="text-[13px] font-semibold text-foreground" centsClassName="hidden" />
          </Link>

          <button onClick={() => setSearchOpen(true)} className="vzs-icon-btn" aria-label="Buscar"><Search className="h-[18px] w-[18px]" /></button>
          <button onClick={() => setNotifOpen(!notifOpen)} className="vzs-icon-btn" aria-label={unreadCount > 0 ? `Notificações, ${unreadCount} novas` : "Notificações"}>
            <Bell className="h-[18px] w-[18px]" />
            {unreadCount > 0 && <span className="vzs-count">{unreadCount > 9 ? "9+" : unreadCount}</span>}
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger className="ml-0.5 shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" aria-label="Minha conta">
              <Avatar className="h-8 w-8">
                <AvatarImage src={profile?.avatar_url || undefined} className="object-cover" />
                <AvatarFallback className="bg-accent text-[13px] font-semibold text-accent-foreground">{initialOf(profile?.full_name)}</AvatarFallback>
              </Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={8} collisionPadding={12} className={accountMenuPanel}>
              <AccountMenuContent
                name={profile?.full_name}
                email={profile?.email}
                avatarUrl={profile?.avatar_url}
                kyc={kyc.resolved ? (kyc.state as KycKey) : "pending"}
                onSignOut={() => void signOut()}
                extra={
                  <>
                    <DropdownMenuItem className="vp-menu-item rounded-[8px]" onSelect={(e) => { e.preventDefault(); toggleTheme(); }}>
                      <span className="vp-menu-chip">{theme === "dark" ? <Sun aria-hidden /> : <Moon aria-hidden />}</span>
                      {theme === "dark" ? "Usar tema claro" : "Usar tema escuro"}
                    </DropdownMenuItem>
                  </>
                }
              />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <GlobalSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      <NotificationPanel open={notifOpen} onClose={() => setNotifOpen(false)} />
    </>
  );
}
