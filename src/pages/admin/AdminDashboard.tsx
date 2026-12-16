import { lazy, Suspense, useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { uniqueChannelName } from "@/lib/realtime";
import { useAuth } from "@/hooks/useAuth";
import { VetzPayLogo } from "@/components/VetzPayLogo";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTheme } from "@/hooks/useTheme";
import { useSellerSkin } from "@/hooks/useSellerSkin";
import { useTableCards } from "@/hooks/useTableCards";
import { useReason } from "@/components/seller-ui/confirm";
import { useIdleLogout } from "@/hooks/useIdleLogout";
import { useMinWidth } from "@/hooks/useMinWidth";
import {
  LogOut, Bell, RefreshCw, PanelLeft, Search, Sun, Moon, SearchX, X, AlertTriangle, Menu,
  LayoutDashboard, Wallet, UserCog, ShieldCheck, Package, Settings, ArrowDownToLine, Users, CreditCard, type LucideIcon,
} from "lucide-react";

/** Ícone de cada seção no menu lateral. */
const SECTION_ICONS: Record<string, LucideIcon> = { core: LayoutDashboard, treasury: Wallet, team: UserCog, risk: ShieldCheck, content: Package, system: Settings };
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";
import { logAdminAction } from "@/lib/auditLog";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { startOfDay, endOfDay } from "date-fns";
import { todayInSaoPaulo } from "@/components/period/periodMeta";
import type { AdminFinancialOverview } from "./tabs/AdminOverviewTab";
import AdminDateBar from "./AdminDateBar";
import { ConsoleBrand, ConsoleCrumb, ConsoleIconButton, ConsoleLink, ConsoleMe, ConsoleQueue } from "@/components/admin/ConsoleChrome";
import "@/styles/vz-admin.css";
/** Atalhos da barra de baixo do celular (só administrador). O resto das telas abre pelo "Menu". */
const ADMIN_TABBAR = [
  { id: "god-mode", label: "Início", icon: LayoutDashboard },
  { id: "withdrawals", label: "Saques", icon: ArrowDownToLine },
  { id: "sellers", label: "Sellers", icon: Users },
  { id: "transactions", label: "Transações", icon: CreditCard },
] as const;

import { canOpenTab, compactBRL, resolveActiveTab, searchSections, sectionsFor, NAV_SECTIONS, PERIOD_TABS } from "./adminNav";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";

const AdminOverviewTab = lazy(() => import("./tabs/AdminOverviewTab"));
const AdminSellersTab = lazy(() => import("./tabs/AdminSellersTab"));
const KycCenter = lazy(() => import("@/features/admin-kyc/KycCenter"));
const ProductsCenter = lazy(() => import("@/features/admin-products/ProductsCenter"));
const FinancialAuditTab = lazy(() => import("@/features/admin-finance/FinancialAuditTab"));
const DisputesCenter = lazy(() => import("@/features/admin-disputes/DisputesCenter"));
const RefundApprovalsTab = lazy(() => import("@/features/admin-finance/RefundApprovalsTab"));
const StaffRequestsTab = lazy(() => import("@/features/admin-finance/StaffRequestsTab"));
const AcquirersPanel = lazy(() => import("@/features/admin-finance/AcquirersPanel"));
const FinancialMetricsPanel = lazy(() => import("@/features/admin-finance/FinancialMetricsPanel").then((m) => ({ default: m.FinancialMetricsPanel })));
const AdminTransactionsTab = lazy(() => import("./tabs/AdminTransactionsTab"));
const AdminWithdrawalsTab = lazy(() => import("./tabs/AdminWithdrawalsTab"));
const CouponsCenter = lazy(() => import("@/features/admin-coupons/CouponsCenter"));
const CoursesCenter = lazy(() => import("@/features/admin-courses/CoursesCenter"));
const AuditCenter = lazy(() => import("@/features/admin-audit/AuditCenter"));
const SettingsCenter = lazy(() => import("@/features/admin-settings/SettingsCenter"));
const AdminEmployeesTab = lazy(() => import("./tabs/AdminEmployeesTab"));
const AdminTopSellersTab = lazy(() => import("./tabs/AdminTopSellersTab"));
const TopProductsCenter = lazy(() => import("@/features/admin-top-products/TopProductsCenter"));
const ErrorsCenter = lazy(() => import("@/features/admin-errors/ErrorsCenter"));
const AdminInactiveSellersTab = lazy(() => import("./tabs/AdminInactiveSellersTab"));
const AdminRiskComplianceTab = lazy(() => import("./tabs/AdminRiskComplianceTab"));
const AdminAbuseMetricsTab = lazy(() => import("./tabs/AdminAbuseMetricsTab"));
const AdminAnalyticsTab = lazy(() => import("./tabs/AdminAnalyticsTab"));
const AdminManagersTab = lazy(() => import("./tabs/AdminManagersTab"));
const AdminStaffCommissionsTab = lazy(() => import("./tabs/AdminStaffCommissionsTab"));
const NotificationsCenter = lazy(() => import("@/features/admin-notifications/NotificationsCenter"));
const AffiliatesCenter = lazy(() => import("@/features/admin-affiliates/AffiliatesCenter"));
const SupportCenter = lazy(() => import("@/features/admin-support/SupportCenter"));
const SubscriptionsCenter = lazy(() => import("@/features/admin-subscriptions/SubscriptionsCenter"));
const ReferralsCenter = lazy(() => import("@/features/admin-referrals/ReferralsCenter"));
const RewardsCenter = lazy(() => import("@/features/admin-rewards/RewardsCenter"));
const RaceCenter = lazy(() => import("@/features/admin-race/RaceCenter"));
const GoalsCenter = lazy(() => import("@/features/admin-goals/GoalsCenter"));
const AdminCommandCenterTab = lazy(() => import("./tabs/AdminCommandCenterTab"));
const ToolsCenter = lazy(() => import("@/features/admin-tools/ToolsCenter"));
const AdminPaymentLinksTab = lazy(() => import("./tabs/AdminPaymentLinksTab"));
const AdminCheckoutDeliveriesTab = lazy(() => import("./tabs/AdminCheckoutDeliveriesTab"));

type TabId = string;

export default function AdminDashboard() {
  const { user, loading: authLoading } = useAuth();
  useIdleLogout(15);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { theme, toggleTheme } = useTheme();
  // Os diálogos do admin (portais fora da casca) usam o kit seller-ui, que depende destas classes no <html>.
  useSellerSkin();
  useTableCards();
  // Marca o <html> enquanto o admin está aberto: os popups ficam fora da casca e pegam o mesmo desenho por aqui.
  useEffect(() => { document.documentElement.classList.add("vp-admin"); return () => document.documentElement.classList.remove("vp-admin"); }, []);
  const { ask: askReason, dialog: reasonDialog } = useReason();
  const [transactions, setTransactions] = useState<Tables<"transactions">[]>([]);
  const [profiles, setProfiles] = useState<Tables<"profiles">[]>([]);
  const [products, setProducts] = useState<Tables<"products">[]>([]);
  const [withdrawals, setWithdrawals] = useState<Tables<"withdrawals">[]>([]);
  const [financialOverview, setFinancialOverview] = useState<AdminFinancialOverview | null>(null);
  const [dataCapHit, setDataCapHit] = useState<{ field: string; count: number }[]>([]);
  const lastLoadAtRef = useRef<number>(0);
  const loadRequestRef = useRef(0);
  const loadInFlightRef = useRef(false);
  const reloadQueuedRef = useRef(false);
  const latestLoadRef = useRef<() => Promise<void>>(async () => {});
  const [isAdmin, setIsAdmin] = useState(false);
  const [isEmployee, setIsEmployee] = useState(false);
  const [hasSupportPerm, setHasSupportPerm] = useState(false);
  const [roleChecked, setRoleChecked] = useState(false);
  const [roleFailed, setRoleFailed] = useState(false);
  const [roleAttempt, setRoleAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  // Falha ao carregar/atualizar os dados do painel: fica na tela até a próxima carga dar certo.
  const [loadError, setLoadError] = useState(false);
  // A aba ativa vive na URL (?tab=...) para sobreviver a refresh e voltar/avançar.
  const urlTab = searchParams.get("tab") ?? "";
  const access = { isEmployee, hasSupportPerm };
  const activeTab: TabId = resolveActiveTab(urlTab, access);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  // Lista de telas ao lado do trilho (computador): pode ser recolhida; a escolha fica neste aparelho.
  const [sideCollapsed, setSideCollapsed] = useState(() => { try { return localStorage.getItem("vzad-side") === "0"; } catch { return false; } });
  useEffect(() => { try { localStorage.setItem("vzad-side", sideCollapsed ? "0" : "1"); } catch { /* sem armazenamento */ } }, [sideCollapsed]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [navQuery, setNavQuery] = useState("");
  const navSearchRef = useRef<HTMLInputElement>(null);
  const topSearchRef = useRef<HTMLInputElement>(null);
  const [topSearchOpen, setTopSearchOpen] = useState(false);
  // Última aba aberta em cada seção: voltar à seção reabre onde a pessoa estava.
  const lastTabBySection = useRef<Record<string, TabId>>({});
  const roomyTop = useMinWidth(1760);
  const openMenuRef = useRef<HTMLButtonElement>(null);
  const closeMenuRef = useRef<HTMLButtonElement>(null);
  const menuWasOpen = useRef(false);
  const isDesktop = useMinWidth(1280);
  const [dateRange, setDateRange] = useState<{ from: Date; to: Date }>(() => {
    const today = todayInSaoPaulo();
    return { from: startOfDay(today), to: endOfDay(today) };
  });
  const latestRangeRef = useRef(dateRange);
  latestRangeRef.current = dateRange;

  const loadData = useCallback(async () => {
    if (loadInFlightRef.current) {
      reloadQueuedRef.current = true;
      return;
    }
    loadInFlightRef.current = true;
    const requestId = ++loadRequestRef.current;
    setSyncing(true);
    try {
      const fromIso = dateRange.from.toISOString();
      const toIso = dateRange.to.toISOString();
      const [dashboardResult, overviewResult] = await Promise.all([
        supabase.rpc("get_admin_dashboard_data" as never, {
          _from: fromIso, _to: toIso,
          _tx_limit: 5000, _profile_limit: 2000, _product_limit: 2000, _withdrawal_limit: 5000,
        } as never),
        supabase.rpc("get_admin_financial_overview" as never, { _from: fromIso, _to: toIso, _bucket: "day" } as never),
      ]);
      if (dashboardResult.error) throw dashboardResult.error;
      if (overviewResult.error) throw overviewResult.error;
      const data = dashboardResult.data;
      const payload = (data ?? {}) as {
        transactions?: Tables<"transactions">[];
        profiles?: Tables<"profiles">[];
        products?: Tables<"products">[];
        withdrawals?: Tables<"withdrawals">[];
      };
      if (requestId !== loadRequestRef.current || latestRangeRef.current !== dateRange) return;
      setTransactions(payload.transactions ?? []);
      setProfiles(payload.profiles ?? []);
      setProducts(payload.products ?? []);
      setWithdrawals(payload.withdrawals ?? []);
      setFinancialOverview((overviewResult.data ?? null) as AdminFinancialOverview | null);
      const caps: { field: string; count: number }[] = [];
      if ((payload.transactions?.length ?? 0) >= 5000) caps.push({ field: "transações", count: 5000 });
      if ((payload.profiles?.length ?? 0) >= 2000) caps.push({ field: "perfis", count: 2000 });
      if ((payload.products?.length ?? 0) >= 2000) caps.push({ field: "produtos", count: 2000 });
      if ((payload.withdrawals?.length ?? 0) >= 5000) caps.push({ field: "saques", count: 5000 });
      setDataCapHit(caps);
      setLastSync(new Date());
      setLoadError(false);
      lastLoadAtRef.current = Date.now();
    } catch {
      // Sem toast: a atualização automática roda a cada minuto e empilharia avisos. O aviso fixo da tela basta.
      if (requestId === loadRequestRef.current) setLoadError(true);
    } finally {
      loadInFlightRef.current = false;
      if (requestId === loadRequestRef.current) setSyncing(false);
      if (reloadQueuedRef.current) {
        reloadQueuedRef.current = false;
        void latestLoadRef.current();
      }
    }
  }, [dateRange.from, dateRange.to]);

  latestLoadRef.current = loadData;

  // ── Role check (runs ONCE when user is available) ──
  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate("/admin-matheus", { replace: true }); return; }
    let cancelled = false;
    setRoleFailed(false);
    (async () => {
      try {
        const [adminRes, employeeRes, permRes] = await Promise.all([
          supabase.rpc("current_user_has_role", { _role: "admin" }),
          supabase.rpc("current_user_has_role", { _role: "employee" }),
          supabase.from("staff_permissions").select("permission_key").eq("user_id", user.id).eq("permission_key", "view_support"),
        ]);
        if (cancelled) return;
        // Erro de rede/servidor não é "sem permissão": não manda para o login, deixa tentar de novo.
        if (adminRes.error || employeeRes.error) throw adminRes.error ?? employeeRes.error;
        const hasAdmin = adminRes.data === true;
        const hasEmployee = employeeRes.data === true;
        const hasSupport = (permRes.data?.length ?? 0) > 0;
        if (!hasAdmin && !hasEmployee) { navigate("/admin-matheus"); return; }
        if (hasAdmin) setIsAdmin(true);
        else if (hasEmployee) setIsEmployee(true);
        setHasSupportPerm(hasSupport);
        setRoleChecked(true);
      } catch {
        if (!cancelled) setRoleFailed(true);
      }
    })();
    return () => { cancelled = true; };
  }, [user, authLoading, navigate, roleAttempt]);

  // ── Data load (independent: reacts to date range changes, no role re-check) ──
  useEffect(() => {
    if (!roleChecked) return;
    let cancelled = false;
    (async () => {
      await loadData();
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [roleChecked, loadData]);

  useEffect(() => {
    if (!roleChecked) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const reconcile = () => {
      if (timer) return;
      const elapsed = Date.now() - lastLoadAtRef.current;
      const wait = Math.max(500, 10_000 - elapsed);
      timer = setTimeout(() => { timer = null; void loadData(); }, wait);
    };
    const channel = supabase.channel(uniqueChannelName("admin-financial-sync"))
      .on("postgres_changes", { event: "*", schema: "public", table: "transactions" }, reconcile)
      .on("postgres_changes", { event: "*", schema: "public", table: "withdrawals" }, reconcile)
      .on("postgres_changes", { event: "*", schema: "public", table: "disputes" }, reconcile)
      .on("postgres_changes", { event: "*", schema: "public", table: "financial_ledger" }, reconcile)
      .on("postgres_changes", { event: "*", schema: "public", table: "balance_adjustments" }, reconcile)
      .subscribe((status) => { if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") reconcile(); });
    const onFocus = () => { if (document.visibilityState === "visible") void loadData(); };
    window.addEventListener("focus", onFocus);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("focus", onFocus);
      void supabase.removeChannel(channel);
    };
  }, [roleChecked, loadData]);

  const handleWithdrawalAction = async (id: string, action: "approved" | "rejected") => {
    if (!isAdmin) { toast.error("Sem permissão"); return; }
    if (action === "approved") {
      toast.error("Saques estão indisponíveis sem uma adquirente configurada.");
      return;
    } else {
      const reason = await askReason({
        title: "Recusar este saque",
        description: "O valor reservado volta para o saldo do seller. O motivo fica registrado na auditoria; o seller recebe só o aviso de saque recusado.",
        label: "Motivo da recusa",
        minLength: 5,
        confirmLabel: "Recusar saque",
        tone: "danger",
      });
      if (!reason) return;
      const { error, data: updated } = await supabase.from("withdrawals").update({ status: "rejected", rejection_reason: reason.slice(0, 500), processed_by: user?.id ?? null }).eq("id", id).eq("status", "pending").select("id");
      if (error) { toast.error("Erro ao recusar"); return; }
      if (!updated || updated.length === 0) { toast.error("Saque já foi processado"); loadData(); return; }
      toast.success("Saque recusado");
      await logAdminAction("reject_withdrawal", "withdrawal", id, { reason });
    }
    loadData();
  };

  const queryClient = useQueryClient();
  const handleLogout = async () => {
    await logAdminAction("admin_logout", "session", user?.id ?? "unknown");
    try { await supabase.auth.signOut(); } catch { /* sem rede: a sessão local é descartada do mesmo jeito */ }
    queryClient.clear();
    navigate("/admin-matheus", { replace: true });
  };

  const fmtCurrency = (v: number) => v === 0 ? "R$ 0,00" : `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const pendingWdCount = withdrawals.filter(w => w.status === "pending").length;
  const activeTabLabel = NAV_SECTIONS.flatMap(s => s.items).find(i => i.id === activeTab)?.label || "";
  const activeSectionLabel = NAV_SECTIONS.find(s => s.items.some(i => i.id === activeTab))?.label || "";

  const handleTabChange = useCallback((tabId: TabId) => {
    if (!canOpenTab(tabId, { isEmployee, hasSupportPerm })) {
      toast.error("Sem permissão para acessar esta área");
      return;
    }
    // Clicar na aba que já está aberta não empilha outra entrada no histórico do navegador.
    if (tabId !== activeTab) setSearchParams({ tab: tabId });
    const scrollable = document.querySelector("[data-admin-content]");
    if (scrollable) scrollable.scrollTop = 0;
    else window.scrollTo(0, 0);
  }, [isEmployee, hasSupportPerm, activeTab, setSearchParams]);

  // ── Auto refresh silencioso a cada 60s (só com a aba do navegador visível) ──
  useEffect(() => {
    if (!roleChecked) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") loadData();
    }, 60_000);
    return () => window.clearInterval(id);
  }, [roleChecked, loadData]);

  // ── Atalhos: ⌘K/Ctrl+K foca a busca de abas, Esc fecha o menu mobile ──
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (window.matchMedia("(min-width: 1280px)").matches) { topSearchRef.current?.focus(); topSearchRef.current?.select(); }
        else { setMobileMenuOpen(true); window.setTimeout(() => navSearchRef.current?.focus(), 60); }
      }
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Menu do celular: abre com o foco no botão de fechar e devolve o foco ao botão que o abriu.
  useEffect(() => {
    if (mobileMenuOpen) {
      menuWasOpen.current = true;
      closeMenuRef.current?.focus();
    } else if (menuWasOpen.current) {
      menuWasOpen.current = false;
      openMenuRef.current?.focus();
    }
  }, [mobileMenuOpen]);

  // Passou para o computador com o menu do celular aberto: fecha para não deixar a película na tela.
  useEffect(() => { if (isDesktop) setMobileMenuOpen(false); }, [isDesktop]);


  const filteredSections = searchSections(sectionsFor(access), navQuery);
  const openFirstMatch = () => {
    const first = filteredSections[0]?.items[0];
    if (!first) return;
    handleTabChange(first.id);
    setNavQuery("");
    setMobileMenuOpen(false);
    setTopSearchOpen(false);
    topSearchRef.current?.blur();
  };

  // Volume aprovado do período: vem do agregado do servidor (não é limitado como as listas abaixo).
  const periodVolume = financialOverview?.summary?.gross_volume;
  const drawerClosed = !mobileMenuOpen;
  const allSections = sectionsFor(access);
  const activeSection = allSections.find(sec => sec.items.some(i => i.id === activeTab)) ?? allSections[0];
  if (activeSection) lastTabBySection.current[activeSection.id] = activeTab;
  const openSection = (sectionId: string) => {
    const sec = allSections.find(x => x.id === sectionId);
    if (!sec) return;
    const remembered = lastTabBySection.current[sectionId];
    const target = remembered && sec.items.some(i => i.id === remembered) ? remembered : sec.items[0]?.id;
    if (target) handleTabChange(target as TabId);
  };
  const searchHits = navQuery.trim() ? filteredSections.flatMap(sec => sec.items.map(i => ({ ...i, section: sec.label }))).slice(0, 8) : [];

  if (roleFailed) {
    return (
      <div className="vzad-wait">
        <div role="alert" className="vzad-wait-box">
          <VetzPayLogo size={36} />
          <h1>Não deu para confirmar seu acesso</h1>
          <p>Costuma ser a conexão. Nenhuma permissão foi alterada. Tente de novo; se continuar, saia e entre outra vez.</p>
          <div className="vzad-wait-actions">
            <button onClick={() => setRoleAttempt((n) => n + 1)} className="vzad-btn" data-kind="primary">
              <RefreshCw className="h-3.5 w-3.5" /> Tentar de novo
            </button>
            <button onClick={handleLogout} className="vzad-btn">Sair</button>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="vzad-wait" role="status">
        <div className="vzad-wait-box">
          <VetzPayLogo size={36} />
          <span className="vzad-wait-line"><RefreshCw className="h-3.5 w-3.5 animate-spin" />Carregando painel...</span>
        </div>
      </div>
    );
  }

  const themeButtonLabel = theme === "dark" ? "Tema claro" : "Tema escuro";
  const pendingLabel = pendingWdCount === 1 ? "1 saque pendente" : `${pendingWdCount} saques pendentes`;
  const SectionIcon = (id: string) => SECTION_ICONS[id] ?? LayoutDashboard;

  return (
    <div className="admin-frame vzad-frame" data-side={sideCollapsed ? "collapsed" : "open"}>
      {/* ═══ Celular e tablet (abaixo de 1280px): gaveta com todas as telas ═══ */}
      {mobileMenuOpen && <div className="vzad-scrim xl:hidden" onClick={() => setMobileMenuOpen(false)} aria-hidden="true" />}
      <aside
        aria-label="Menu do painel"
        {...(drawerClosed ? ({ inert: "" } as object) : {})}
        data-open={mobileMenuOpen ? "true" : "false"}
        className="vzad-drawer xl:hidden"
      >
        <div className="vzad-side-head">
          <ConsoleBrand tag={isEmployee ? "equipe" : "admin"} />
          <ConsoleIconButton ref={closeMenuRef} onClick={() => setMobileMenuOpen(false)} aria-label="Fechar menu" className="ml-auto">
            <X />
          </ConsoleIconButton>
        </div>
        <div className="vzad-drawer-search">
          <Search aria-hidden />
          <input
            ref={navSearchRef}
            value={navQuery}
            onChange={(e) => setNavQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); openFirstMatch(); }
              if (e.key === "Escape" && navQuery) { e.stopPropagation(); setNavQuery(""); }
            }}
            placeholder="Buscar tela"
            aria-label="Buscar aba do painel"
          />
        </div>
        <nav aria-label="Abas do painel" className="vzad-side-nav">
          {filteredSections.length === 0 && (
            <div className="flex flex-col items-center gap-2 px-3 py-10 text-center">
              <SearchX className="h-5 w-5 text-muted-foreground" />
              <p className="text-[13px] text-muted-foreground">Nenhuma tela encontrada para "{navQuery}".</p>
              <button onClick={() => setNavQuery("")} className="text-[12.5px] font-semibold text-primary underline-offset-2 hover:underline">Limpar busca</button>
            </div>
          )}
          {filteredSections.map((section) => (
            <div key={section.id}>
              <p className="vzad-group">{section.label}</p>
              <ul className="vzad-side-list">
                {section.items.map((item) => (
                  <li key={item.id}>
                    <ConsoleLink icon={item.icon} label={item.label} active={activeTab === item.id}
                      count={item.id === "withdrawals" ? pendingWdCount : undefined} countLabel={pendingLabel}
                      onClick={() => { handleTabChange(item.id); setMobileMenuOpen(false); }} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="vzad-drawer-foot">
          <button onClick={toggleTheme} className="vzad-link sm:!hidden">
            {theme === "dark" ? <Sun strokeWidth={1.9} /> : <Moon strokeWidth={1.9} />}<span className="vzad-link-label">{themeButtonLabel}</span>
          </button>
          <button onClick={handleLogout} aria-label="Sair do painel" className="vzad-link">
            <LogOut strokeWidth={1.9} /><span className="vzad-link-label">Sair</span>
          </button>
        </div>
      </aside>

      {/* ═══ Computador: trilho de seções + lista de telas da seção ═══ */}
      <div className="vzad-rail hidden xl:flex">
        <div className="vzad-rail-brand"><VetzPayLogo size={30} /></div>
        <nav aria-label="Seções do painel" className="w-full">
          <ul className="vzad-rail-list">
            {allSections.map((sec) => {
              const Icon = SectionIcon(sec.id);
              const active = sec.id === activeSection?.id;
              const badge = sec.items.some((i) => i.id === "withdrawals") && pendingWdCount > 0;
              return (
                <li key={sec.id}>
                  <button type="button" data-active={active ? "true" : "false"} aria-current={active ? "true" : undefined}
                    title={sec.label} onClick={() => { if (active) setSideCollapsed((v) => !v); else { setSideCollapsed(false); openSection(sec.id); } }}
                    className="vzad-rail-btn">
                    <Icon strokeWidth={1.9} />
                    <span>{sec.label}</span>
                    {badge && !active && <i aria-hidden className="vzad-rail-dot" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="vzad-rail-foot">
          <ConsoleIconButton onClick={() => setSideCollapsed((v) => !v)} aria-label={sideCollapsed ? "Mostrar lista de telas" : "Recolher lista de telas"} title={sideCollapsed ? "Mostrar lista de telas" : "Recolher lista de telas"}>
            <PanelLeft />
          </ConsoleIconButton>
        </div>
      </div>

      {activeSection && (
        <div className="vzad-side hidden xl:flex">
          <div className="vzad-side-head">
            <p className="vzad-side-title">{activeSection.label}</p>
            <span className="vzad-side-meta vzad-mono">{activeSection.items.length} telas</span>
          </div>
          <nav aria-label={`Telas de ${activeSection.label}`} className="vzad-side-nav">
            <ul className="vzad-side-list">
              {activeSection.items.map((item) => (
                <li key={item.id}>
                  <ConsoleLink icon={item.icon} label={item.label} active={activeTab === item.id}
                    count={item.id === "withdrawals" ? pendingWdCount : undefined} countLabel={pendingLabel}
                    onClick={() => handleTabChange(item.id)} />
                </li>
              ))}
            </ul>
          </nav>
          {isAdmin && pendingWdCount > 0 && activeTab !== "withdrawals" && (
            <div className="[@media(max-height:720px)]:hidden">
              <ConsoleQueue label="Saques em revisão" value={String(pendingWdCount)} action="Revisar saques" onClick={() => handleTabChange("withdrawals")} />
            </div>
          )}
        </div>
      )}

      {/* ═══ Coluna principal ═══ */}
      <div className="vzad-col">
        <header className="vzad-top">
          {/* Com a barra de baixo (administrador), o menu abre por lá; o botão do topo fica só para quem não tem a barra. */}
          {!isAdmin && (
            <ConsoleIconButton ref={openMenuRef} onClick={() => setMobileMenuOpen(true)} aria-label="Abrir menu" aria-expanded={mobileMenuOpen} className="xl:!hidden">
              <PanelLeft />
            </ConsoleIconButton>
          )}
          <span className="xl:hidden"><VetzPayLogo size={26} /></span>
          <ConsoleCrumb as="h2" section={activeSectionLabel} page={activeTabLabel} />

          <div className="vzad-search hidden xl:block">
            <Search className="vzad-search-icon" aria-hidden />
            <input
              ref={topSearchRef}
              value={navQuery}
              onChange={(e) => { setNavQuery(e.target.value); setTopSearchOpen(true); }}
              onFocus={() => setTopSearchOpen(true)}
              onBlur={() => window.setTimeout(() => setTopSearchOpen(false), 140)}
              onKeyDown={(e) => {
                if (e.key === "Enter") { e.preventDefault(); openFirstMatch(); }
                if (e.key === "Escape") { e.stopPropagation(); setNavQuery(""); (e.target as HTMLInputElement).blur(); }
              }}
              placeholder="Ir para uma tela"
              aria-label="Buscar tela do painel"
              role="combobox" aria-expanded={topSearchOpen && navQuery.trim().length > 0} aria-controls="vzad-search-list"
              className="vzad-search-input"
            />
            <kbd className="vzad-kbd">Ctrl K</kbd>
            {topSearchOpen && navQuery.trim() && (
              <div id="vzad-search-list" role="listbox" className="vzad-search-list">
                {searchHits.length === 0 ? (
                  <p className="vzad-search-empty">Nenhuma tela com "{navQuery}".</p>
                ) : searchHits.map((hit, idx) => (
                  <button key={hit.id} type="button" role="option" aria-selected={idx === 0} data-first={idx === 0 ? "true" : undefined}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => { handleTabChange(hit.id as TabId); setNavQuery(""); setTopSearchOpen(false); topSearchRef.current?.blur(); }}
                    className="vzad-hit">
                    <hit.icon /><span>{hit.label}</span><small>{hit.section}</small>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="vzad-top-right">
            {isEmployee && <span className="ax-tag" data-tone="warning">Equipe</span>}
            {loadError ? (
              <span className="vzad-sync" data-state="error"><i aria-hidden />Falha ao atualizar</span>
            ) : lastSync ? (
              <span className="vzad-sync" title="Atualiza automaticamente a cada 60s"><i aria-hidden />Atualizado às {lastSync.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
            ) : null}
            {PERIOD_TABS.has(activeTab) && <div className="vzad-period"><AdminDateBar range={dateRange} onChange={setDateRange} compact={!roomyTop} /></div>}
            <span className="vzad-divider max-sm:hidden" aria-hidden />
            <ConsoleIconButton onClick={loadData} disabled={syncing} aria-label="Atualizar dados"
              title={lastSync ? `Atualizar agora. Última atualização às ${lastSync.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}; o painel atualiza sozinho a cada minuto.` : "Atualizar agora"}>
              <RefreshCw className={cn(syncing && "animate-spin")} />
            </ConsoleIconButton>
            <ConsoleIconButton onClick={toggleTheme} aria-label={themeButtonLabel} title={themeButtonLabel} className="max-sm:!hidden">
              {theme === "dark" ? <Sun /> : <Moon />}
            </ConsoleIconButton>
            <ConsoleIconButton
              onClick={() => handleTabChange(pendingWdCount > 0 && isAdmin ? "withdrawals" : isAdmin ? "notifications" : "god-mode")}
              aria-label={pendingWdCount > 0 ? `${pendingLabel}. Abrir Saques` : "Abrir Notificações"}
              title={pendingWdCount > 0 ? pendingLabel : "Notificações"}
              badge={pendingWdCount > 0 ? (pendingWdCount > 9 ? "9+" : pendingWdCount) : undefined}
            >
              <Bell />
            </ConsoleIconButton>
            <ConsoleMe title={isEmployee ? "Equipe" : "Administrador"} subtitle="Painel admin" />
            <ConsoleIconButton onClick={handleLogout} aria-label="Sair do painel" title="Sair" className="!hidden xl:!grid">
              <LogOut />
            </ConsoleIconButton>
          </div>
        </header>

        {/* Conteúdo */}
        <main className="admin-shell vzad-main scrollbar-thin" data-admin-content>
          <div className="vzad-page admin-fluid" key={activeTab}>
            <div className="vzad-page-inner">
              {loadError && (
                <div role="alert" className="vzad-alert">
                  <span className="flex min-w-0 items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      {lastSync
                        ? `Não foi possível atualizar os dados do painel. Vendas, sellers e saques abaixo são de ${lastSync.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}.`
                        : "Não foi possível carregar os dados do painel (vendas, sellers, produtos e saques do período). Os números abaixo ainda não foram carregados."}
                    </span>
                  </span>
                  <button onClick={loadData} disabled={syncing} className="shrink-0 disabled:opacity-60">Tentar de novo</button>
                </div>
              )}
              <Suspense fallback={<div className="min-h-[320px] rounded-[14px] border border-border bg-card/40" aria-label="Carregando área administrativa" />}>
              {activeTab === "god-mode" && (
                <>
                {dataCapHit.length > 0 && (
                  <div className="vzad-alert" data-tone="warning">
                    <span>
                      Mostrando os {dataCapHit.map(c => `${c.count} ${c.field} mais recentes`).join(", ")} — pode haver mais dados no período selecionado.
                    </span>
                  </div>
                )}
                <AdminOverviewTab
                  transactions={transactions} profiles={profiles} products={products}
                  withdrawals={withdrawals} onWithdrawalAction={handleWithdrawalAction}
                  fmtCurrency={fmtCurrency}
                  isEmployee={isEmployee} dateRange={dateRange}
                   financialOverview={financialOverview}
                  onNavigate={(id) => handleTabChange(id as TabId)}
                />
                </>
              )}
              {activeTab === "tools" && <ToolsCenter isAdmin={isAdmin} dateRange={dateRange} />}
              {activeTab === "command-center" && isAdmin && (
                <AdminCommandCenterTab
                  dateRange={dateRange}
                  fmtCurrency={fmtCurrency}
                  onNavigate={(id) => handleTabChange(id as TabId)}
                />
              )}
              {activeTab === "analytics" && isAdmin && (
                <AdminAnalyticsTab dateRange={dateRange} fmtCurrency={fmtCurrency} />
              )}
              {activeTab === "transactions" && (
                <AdminTransactionsTab profiles={profiles} products={products} dateRange={dateRange} onNavigate={isAdmin ? (id) => handleTabChange(id as TabId) : undefined} />
              )}
              {activeTab === "sellers" && isAdmin && (
                <AdminSellersTab profiles={profiles} transactions={transactions} withdrawals={withdrawals} onReload={loadData} fmtCurrency={fmtCurrency} isAdmin={isAdmin} dateRange={dateRange} />
              )}
              {activeTab === "kyc" && isAdmin && <KycCenter isAdmin={isAdmin} />}
              {activeTab === "products" && <ProductsCenter isAdmin={isAdmin} />}
              {activeTab === "top-sellers" && isAdmin && (
                <AdminTopSellersTab dateRange={dateRange} fmtCurrency={fmtCurrency} />
              )}
              {activeTab === "top-products" && isAdmin && (
                <TopProductsCenter dateRange={dateRange} fmtCurrency={fmtCurrency} />
              )}
              {activeTab === "withdrawals" && isAdmin && (
                <AdminWithdrawalsTab withdrawals={withdrawals} profiles={profiles} onReload={loadData} />
              )}
              {activeTab === "risk-compliance" && isAdmin && (
                <AdminRiskComplianceTab />
              )}
              {activeTab === "abuse-metrics" && isAdmin && <AdminAbuseMetricsTab />}
              {activeTab === "financial-audit" && isAdmin && <FinancialAuditTab profiles={profiles} />}
              {activeTab === "refund-approvals" && isAdmin && <RefundApprovalsTab />}
              {activeTab === "staff-requests" && isAdmin && <StaffRequestsTab profiles={profiles} />}
              {activeTab === "acquirers-panel" && isAdmin && <AcquirersPanel profiles={profiles} />}
              {activeTab === "fin-metrics" && isAdmin && (
                <div className="space-y-6 animate-fade-in">
                  <AdminPageHeader
                    eyebrow="Financeiro · Métricas"
                    title="Métricas financeiras"
                    subtitle="Quanto entra, quanto sai e cada tipo de taxa, por período, seller e adquirente. O período daqui é próprio e não segue o seletor do topo."
                  />
                  <FinancialMetricsPanel profiles={profiles} />
                </div>
              )}
              {["medpix", "refunds", "chargeback", "premed"].includes(activeTab) && isAdmin && (
                <DisputesCenter
                  onNavigate={(id) => handleTabChange(id as TabId)}
                  initialType={activeTab === "refunds" ? "refund" : activeTab === "premed" ? "pre_med_pix" : activeTab === "chargeback" ? "chargeback" : "medpix"}
                />
              )}
              {activeTab === "employees" && isAdmin && <AdminEmployeesTab profiles={profiles} onReload={loadData} />}
              {activeTab === "managers" && isAdmin && <AdminManagersTab profiles={profiles} onReload={loadData} />}
              {activeTab === "staff-commissions" && isAdmin && <AdminStaffCommissionsTab profiles={profiles} />}
              {activeTab === "notifications" && isAdmin && <NotificationsCenter isAdmin={isAdmin} />}
              {activeTab === "coupons" && isAdmin && <CouponsCenter isAdmin={isAdmin} />}
              {activeTab === "courses" && isAdmin && <CoursesCenter isAdmin={isAdmin} />}
              {activeTab === "affiliates" && isAdmin && <AffiliatesCenter isAdmin={isAdmin} />}
              {activeTab === "subscriptions" && isAdmin && <SubscriptionsCenter isAdmin={isAdmin} />}
              {activeTab === "referrals" && isAdmin && <ReferralsCenter isAdmin={isAdmin} />}
              {activeTab === "payment-links" && isAdmin && <AdminPaymentLinksTab />}
              {activeTab === "checkout-deliveries" && isAdmin && <AdminCheckoutDeliveriesTab />}
              {activeTab === "support" && (isAdmin || hasSupportPerm) && <SupportCenter isAdmin={isAdmin} hasSupportAccess={hasSupportPerm} />}
              {activeTab === "rewards" && <RewardsCenter isAdmin={isAdmin} />}
              {activeTab === "corridas" && <RaceCenter isAdmin={isAdmin} />}
              {activeTab === "goals" && <GoalsCenter isAdmin={isAdmin} />}
              {activeTab === "audit" && isAdmin && <AuditCenter isAdmin={isAdmin} />}
              {activeTab === "error-logs" && isAdmin && <ErrorsCenter isAdmin={isAdmin} />}
              {activeTab === "inactive-sellers" && isAdmin && (
                <AdminInactiveSellersTab fmtCurrency={fmtCurrency} />
              )}
              {activeTab === "settings" && isAdmin && <SettingsCenter isAdmin={isAdmin} onNavigate={(id) => handleTabChange(id as TabId)} />}
              </Suspense>
            </div>
          </div>
        </main>

        {/* Barra de baixo no celular e no tablet (abaixo de 1280px): as quatro telas do dia a dia e o menu com o resto. */}
        {isAdmin && (
          <nav aria-label="Atalhos do painel" className="vzad-tabbar xl:hidden">
            {ADMIN_TABBAR.map((item) => {
              const active = activeTab === item.id;
              const badge = item.id === "withdrawals" && pendingWdCount > 0;
              return (
                <button key={item.id} type="button" onClick={() => handleTabChange(item.id as TabId)} aria-current={active ? "page" : undefined} data-active={active ? "true" : undefined} className="vzad-tab">
                  <item.icon strokeWidth={active ? 2.2 : 1.9} />
                  {badge && <span className="vzad-ib-badge" aria-label={pendingLabel}>{pendingWdCount > 99 ? "99+" : pendingWdCount}</span>}
                  <span className="vzad-tab-label">{item.label}</span>
                </button>
              );
            })}
            <button ref={openMenuRef} type="button" onClick={() => setMobileMenuOpen(true)} aria-label="Abrir o menu com todas as telas" aria-expanded={mobileMenuOpen} data-active={!ADMIN_TABBAR.some((i) => i.id === activeTab) ? "true" : undefined} className="vzad-tab">
              <Menu strokeWidth={1.9} />
              <span className="vzad-tab-label">Menu</span>
            </button>
          </nav>
        )}
      </div>
      {reasonDialog}
    </div>
  );
}
