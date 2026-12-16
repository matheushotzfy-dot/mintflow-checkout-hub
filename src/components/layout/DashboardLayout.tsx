import { SidebarProvider } from "@/components/ui/sidebar";
import { supabase } from "@/integrations/supabase/client";
import { SellerTopbar } from "@/components/seller-shell/SellerTopbar";
import { MobileBottomNav } from "./MobileBottomNav";
import { MobileRevenueBar } from "./MobileRevenueBar";
import { GlobalSearchDialog } from "./GlobalSearchDialog";
import { NotificationPanel, useNotificationCount } from "@/components/NotificationPanel";
import { KycOnboardingPopup } from "@/components/KycOnboardingPopup";
import { PinnedNotices } from "@/features/notifications/PinnedNotices";
import { useNotificationsLive } from "@/features/notifications/useNotificationsLive";
import { Outlet, useNavigate } from "react-router-dom";

import { AlertTriangle, ArrowRight, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { ProfileProvider, useProfile } from "@/hooks/useProfile";
import { usePrefetchDashboardData, useWithdrawals, useLedgerBalance } from "@/hooks/useQueryData";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { useSupportAlerts } from "@/hooks/useSupportUnread";
import { Suspense, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import "@/styles/vz-shell.css";
import { cn } from "@/lib/utils";
import { useKycStatus } from "@/hooks/useKycStatus";
import { usePrivacyMode } from "@/hooks/usePrivacyMode";
import { prefetchIdleRoutes } from "@/lib/routePrefetch";
import { kycBanner, topbarKyc, type KycKey } from "@/components/account/accountMeta";



/** Enquanto a página do painel carrega, a casca (menu, topo) continua na tela. */
function PageFallback() {
  return (
    <div className="vp-late flex min-h-[50vh] w-full items-center justify-center">
      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-label="Carregando" />
    </div>
  );
}

function DashboardLayoutInner() {
 const { user } = useAuth();
 const { theme, toggleTheme } = useTheme();
 const { profile } = useProfile();
 const kyc = useKycStatus();
 const kycLook = kyc.resolved ? topbarKyc(kyc.state as KycKey) : { label: "Verificação pendente", tone: "warn" as const };
 const kycBannerInfo = kyc.resolved ? kycBanner(kyc.state as KycKey) : null;
 usePrefetchDashboardData();
 useRealtimeSync();
 useSupportAlerts();
 // Sino, avisos fixados da equipe e "Venda aprovada" / "Pix gerado" na tela.
 useNotificationsLive();
 // Aquece os chunks das abas mais usadas em segundo plano (evita "só carregando").
 useEffect(() => { prefetchIdleRoutes(); }, []);
 // Identidade do seller: clara (a do cadastro) por padrão; escura só se o perfil escolher "escuro".
 // As classes ficam no <html> para que diálogos e menus em portal herdem os mesmos tokens.
 useEffect(() => {
   const root = document.documentElement;
   root.classList.add("vp-seller");
   root.classList.toggle("vp-noir", theme === "dark");
   return () => root.classList.remove("vp-seller", "vp-noir");
 }, [theme]);
 const navigate = useNavigate();

  const { pathname, search } = useLocation();
  // O Suporte guarda rascunhos e a conversa aberta no estado da página e limpa ?novo=/?chamado= depois de usar:
  // trocar a query ali não pode remontar a tela.
  const routeKey = pathname === "/suporte" ? pathname : pathname + search;
 const scrollRef = useRef<HTMLDivElement>(null);
 const [searchOpen, setSearchOpen] = useState(false);
 const [notifOpen, setNotifOpen] = useState(false);
   const unreadCount = useNotificationCount();
   const { data: withdrawals = [] } = useWithdrawals();
   const { data: ledgerBalance = 0 } = useLedgerBalance();
   const { hidden: privacyHidden, toggle: togglePrivacy } = usePrivacyMode();
   // Single source of truth: ledger RPC (same as Dashboard / Extrato / Saques)
   const balance = ledgerBalance;


  useEffect(() => {
  scrollRef.current?.scrollTo({ top: 0, left: 0 });
   }, [routeKey]);

 // Cmd+K shortcut
 useEffect(() => {
 const handler = (e: KeyboardEvent) => {
 if ((e.metaKey || e.ctrlKey) && e.key === "k") {
 e.preventDefault();
 setSearchOpen(true);
 }
 };
 window.addEventListener("keydown", handler);
 return () => window.removeEventListener("keydown", handler);
 }, []);

 const support = pathname === "/suporte";
 const wide = pathname.startsWith("/premiacoes");

 return (
      <SidebarProvider open={false} onOpenChange={() => {}} className="block">
  <div className="vp-seller-shell vp-stage vzs-shell flex h-full w-full flex-col">
          <SellerTopbar
            unread={unreadCount}
            onOpenNotifications={() => setNotifOpen(!notifOpen)}
            onOpenSearch={() => setSearchOpen(true)}
            avatarUrl={profile?.avatar_url}
            name={profile?.full_name}
            email={profile?.email}
            kyc={kyc.resolved ? (kyc.state as KycKey) : undefined}
            kycApproved={kyc.approved}
            kycLabel={kycLook.label}
            kycTone={kycLook.tone}
            balance={balance}
            hidden={privacyHidden}
            onToggleHidden={togglePrivacy}
          />
          <MobileRevenueBar />

  <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
 {/* Aviso da verificação: uma linha fina no topo do conteúdo, na largura da página. */}
 {kyc.resolved && kycBannerInfo && (
 <div className="vzs-wrap w-full shrink-0 pt-3">
 <button
 type="button"
 onClick={() => navigate(kycBannerInfo.to)}
 data-tone={kycBannerInfo.tone === "alert" ? "alert" : "warn"}
 className="vzs-notice seller-clickable"
 >
 <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
 <span className="flex-1 text-left">{kycBannerInfo.text}</span>
 <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
 </button>
 </div>
 )}

             <div ref={scrollRef} className={cn("dashboard-scroll-field relative z-10 flex-1 min-h-0", support ? "flex flex-col overflow-hidden pb-[76px] lg:pb-0" : "overflow-y-auto overscroll-contain pb-28 lg:pb-14")}>
   <div className={cn("w-full", support ? "flex min-h-0 flex-1 flex-col" : wide ? "px-4 pt-4 sm:px-6 lg:px-8 lg:pt-7" : "vzs-wrap pt-4 lg:pt-7")}>
  <PinnedNotices className={cn("shrink-0", support ? "vzs-wrap w-full pt-3" : "mb-5")} />
  <div key={routeKey} className={cn("page-fluid", support && "flex min-h-0 flex-1 flex-col")}>
  <Suspense fallback={<PageFallback />}><Outlet /></Suspense>
  </div>
  </div>
 </div>
 </div>

 <MobileBottomNav />
 </div>

 <GlobalSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
 <NotificationPanel open={notifOpen} onClose={() => setNotifOpen(false)} />

 <KycOnboardingPopup />
 </SidebarProvider>
 );
}

export function DashboardLayout() {
 return (
 <ProfileProvider>
 <DashboardLayoutInner />
 </ProfileProvider>
 );
}
