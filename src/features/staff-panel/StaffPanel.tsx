import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { endOfDay, startOfDay, subDays } from "date-fns";
import { AlertTriangle, Coins, CreditCard, Gauge, LifeBuoy, LogOut, Moon, PanelLeft, RefreshCw, Send, Sun, Users, X, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useTheme } from "@/hooks/useTheme";
import { useSellerSkin } from "@/hooks/useSellerSkin";
import { useIdleLogout } from "@/hooks/useIdleLogout";
import { useMinWidth } from "@/hooks/useMinWidth";
import { cn } from "@/lib/utils";
import AdminDateBar from "@/pages/admin/AdminDateBar";
import { ROLE_LABEL, firstName, parsePortfolio, staffError, type Portfolio, type SectionId } from "./staffPanelModel";
import { useAuth } from "@/hooks/useAuth";
import { ConsoleBrand, ConsoleCrumb, ConsoleIconButton, ConsoleLink, ConsoleMe, ConsoleQueue } from "@/components/admin/ConsoleChrome";
import "@/styles/vz-admin.css";
import { PlatformScopeProvider } from "./scope";
import { PortfolioSection } from "./PortfolioSection";
import { SellersSection } from "./SellersSection";
import { SellerSheet } from "./SellerSheet";

const TransactionsSection = lazy(() => import("./TransactionsSection"));
const CommissionSection = lazy(() => import("./CommissionSection"));
const RequestsSection = lazy(() => import("./RequestsSection"));
const SupportCenter = lazy(() => import("@/features/admin-support/SupportCenter"));

interface NavEntry { id: SectionId; label: string; icon: LucideIcon; hint: string }

/** Seções que a conta pode abrir: depende do papel (gerente tem comissão e pedidos) e das permissões. */
export function sectionsFor(p: Pick<Portfolio, "role" | "flags"> | null): NavEntry[] {
  const platform = p?.role === "employee";
  const all: (NavEntry & { show: boolean })[] = [
    { id: "carteira", label: platform ? "Visão geral" : "Carteira", icon: Gauge, hint: platform ? "A plataforma no período" : "Sua carteira no período", show: true },
    { id: "sellers", label: "Sellers", icon: Users, hint: platform ? "Todos os sellers da plataforma" : "Sellers da sua carteira", show: true },
    { id: "vendas", label: "Vendas", icon: CreditCard, hint: platform ? "Vendas da plataforma" : "Vendas da carteira", show: !!p?.flags.viewTransactions },
    { id: "suporte", label: "Suporte", icon: LifeBuoy, hint: "Chamados dos sellers", show: !!p?.flags.viewSupport },
    { id: "comissao", label: "Comissão", icon: Coins, hint: "Seu saldo e pagamentos", show: p?.role === "manager" },
    { id: "pedidos", label: "Pedidos ao dono", icon: Send, hint: "Pedidos que só o dono aprova", show: p?.role === "manager" },
  ];
  return all.filter((s) => s.show).map(({ show: _show, ...s }) => s);
}

const PERIOD_SECTIONS = new Set<SectionId>(["carteira", "sellers", "vendas", "comissao"]);

/**
 * Painel da equipe. Gerente: só a carteira dele, desde o vínculo, com comissão e pedidos ao dono. Funcionário:
 * todos os sellers da plataforma, cada coisa com a permissão que o dono marcou. Quem decide o alcance é o servidor
 * (`app_private.staff_reach`); cada ação é conferida de novo lá (permissão + alcance).
 */
export default function StaffPanel() {
  useSellerSkin();
  useIdleLogout(30, "/gerentes");
  useEffect(() => {
    document.documentElement.classList.add("vp-admin");
    return () => document.documentElement.classList.remove("vp-admin");
  }, []);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { theme, toggleTheme } = useTheme();
  const [params, setParams] = useSearchParams();
  const [range, setRange] = useState(() => ({ from: startOfDay(subDays(new Date(), 29)), to: endOfDay(new Date()) }));
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [openSeller, setOpenSeller] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const openMenuRef = useRef<HTMLButtonElement>(null);
  // No desktop o menu está sempre à vista; no celular ele é uma gaveta e fica `inert` enquanto fechada.
  const desktop = useMinWidth(1280);
  const roomyTop = useMinWidth(1760);

  const q = useQuery({
    queryKey: ["staff-portfolio", range.from.toISOString(), range.to.toISOString(), page, search],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_staff_portfolio_dashboard", { _from: range.from.toISOString(), _to: range.to.toISOString(), _page: page, _search: search });
      if (error) throw error;
      return parsePortfolio(data);
    },
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  // O nome de quem entrou, para a saudação. A chave leva o id da conta: o nome de um nunca aparece para outro.
  const { user } = useAuth();
  const me = useQuery({
    queryKey: ["staff-me", user?.id ?? null],
    enabled: !!user?.id,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      try {
        const { data: row } = await supabase.from("profiles").select("full_name").eq("user_id", user!.id).maybeSingle();
        return firstName((row as { full_name?: string | null } | null)?.full_name) || null;
      } catch { return null; }
    },
  });

  const data = q.data ?? null;
  const sections = useMemo(() => sectionsFor(data), [data]);
  const requested = (params.get("s") ?? "carteira") as SectionId;
  const active: SectionId = sections.some((s) => s.id === requested) ? requested : "carteira";
  const current = sections.find((s) => s.id === active);

  const go = (id: SectionId) => {
    setMenuOpen(false);
    setParams((p) => { const n = new URLSearchParams(p); if (id === "carteira") n.delete("s"); else n.set("s", id); return n; }, { replace: true });
  };

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setMenuOpen(false); openMenuRef.current?.focus(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const logout = async () => {
    await supabase.auth.signOut();
    qc.clear();
    navigate("/gerentes", { replace: true });
  };

  const refreshAll = () => { void qc.invalidateQueries({ queryKey: ["staff-portfolio"] }); void qc.invalidateQueries({ queryKey: ["staff-seller"] }); void qc.invalidateQueries({ queryKey: ["staff-tx"] }); void qc.invalidateQueries({ queryKey: ["staff-commission"] }); };
  const themeLabel = theme === "dark" ? "Tema claro" : "Tema escuro";

  const platform = data?.role === "employee";
  const kyc = data?.metrics.kycPending ?? 0;
  const canReview = !!data && (data.flags.approveKyc || data.flags.rejectKyc);

  return (
    <PlatformScopeProvider value={platform}>
    <div className="admin-frame vzad-frame">
      {menuOpen && <div className="vzad-scrim xl:hidden" onClick={() => setMenuOpen(false)} role="presentation" />}

      {/* Lista de seções: fixa a partir de 1280px; abaixo disso é uma gaveta. */}
      <aside
        aria-label="Menu do painel da equipe"
        {...(!desktop && !menuOpen ? ({ inert: "" } as object) : {})}
        data-open={menuOpen ? "true" : "false"}
        className="vzad-side vzad-staff-side flex max-xl:fixed max-xl:left-0 max-xl:top-0 max-xl:z-[70] max-xl:w-[300px] max-xl:max-w-[88vw] max-xl:bg-background"
      >
        <div className="vzad-side-head">
          <ConsoleBrand tag="equipe" />
          <ConsoleIconButton onClick={() => setMenuOpen(false)} aria-label="Fechar menu" className="ml-auto xl:!hidden"><X /></ConsoleIconButton>
        </div>
        <nav aria-label="Seções do painel" className="vzad-side-nav">
          <p className="vzad-group">{platform ? "Plataforma" : "Sua carteira"}</p>
          <ul className="vzad-side-list">
            {sections.map((s) => (
              <li key={s.id}>
                <ConsoleLink icon={s.icon} label={s.label} active={active === s.id} onClick={() => go(s.id)}
                  count={s.id === "sellers" ? kyc : undefined} countLabel={kyc === 1 ? "1 verificação para analisar" : `${kyc} verificações para analisar`} />
              </li>
            ))}
          </ul>
          {data && !data.flags.viewTransactions && !data.flags.viewSupport && data.role === "employee" && (
            <p className="vzad-side-note">Vendas e suporte aparecem aqui quando o dono liberar essas permissões para você.</p>
          )}
        </nav>
        {canReview && kyc > 0 && active !== "sellers" && (
          <div className="[@media(max-height:720px)]:hidden">
            <ConsoleQueue label="Verificações esperando" value={String(kyc)} action="Abrir sellers" onClick={() => go("sellers")} />
          </div>
        )}
        <div className="vzad-drawer-foot xl:hidden">
          <button onClick={toggleTheme} className="vzad-link sm:!hidden">{theme === "dark" ? <Sun strokeWidth={1.9} /> : <Moon strokeWidth={1.9} />}<span className="vzad-link-label">{themeLabel}</span></button>
          <button onClick={() => void logout()} className="vzad-link"><LogOut strokeWidth={1.9} /><span className="vzad-link-label">Sair</span></button>
        </div>
      </aside>

      <div className="vzad-col">
        <header className="vzad-top">
          <ConsoleIconButton ref={openMenuRef} onClick={() => setMenuOpen(true)} aria-label="Abrir menu" aria-expanded={menuOpen} className="xl:!hidden"><PanelLeft /></ConsoleIconButton>
          <ConsoleCrumb section={platform ? "Plataforma" : "Carteira"} page={current?.label ?? (platform ? "Visão geral" : "Carteira")} />
          <div className="vzad-top-right">
            {PERIOD_SECTIONS.has(active) && <div className="vzad-period"><AdminDateBar range={range} onChange={(r) => { setRange(r); setPage(1); }} compact={!roomyTop} /></div>}
            <span className="vzad-divider max-sm:hidden" aria-hidden />
            <ConsoleIconButton onClick={refreshAll} disabled={q.isFetching} aria-label="Atualizar" title="Atualizar agora. O painel também atualiza sozinho a cada minuto.">
              <RefreshCw className={cn(q.isFetching && "animate-spin")} />
            </ConsoleIconButton>
            <ConsoleIconButton onClick={toggleTheme} aria-label={themeLabel} title={themeLabel} className="max-sm:!hidden">{theme === "dark" ? <Sun /> : <Moon />}</ConsoleIconButton>
            <ConsoleMe title={data ? ROLE_LABEL[data.role] : "Equipe"} subtitle={data ? (platform ? "Toda a plataforma" : "Sellers da carteira") : "Painel da equipe"} />
            <ConsoleIconButton onClick={() => void logout()} aria-label="Sair do painel" title="Sair" className="!hidden xl:!grid"><LogOut /></ConsoleIconButton>
          </div>
        </header>

        <main className="admin-shell vzad-main scrollbar-thin" data-admin-content>
          <div className="vzad-page admin-fluid">
            <div className="vzad-page-inner">
              {q.isError && (
                <div role="alert" className="vzad-alert">
                  <span className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{data ? "Não foi possível atualizar. Os números abaixo são da última leitura." : `Não foi possível carregar sua carteira. ${staffError(q.error)}`}</span>
                  <button onClick={() => void q.refetch()} className="shrink-0">Tentar de novo</button>
                </div>
              )}
              <Suspense fallback={<div className="min-h-[320px] rounded-[14px] border border-border bg-card/40" aria-label="Carregando" />}>
                {active === "carteira" && <PortfolioSection data={data} loading={q.isPending} range={range} onOpenSeller={setOpenSeller} onGo={go} name={me.data ?? null} />}
                {active === "sellers" && (
                  <SellersSection data={data} loading={q.isPending} fetching={q.isFetching} search={search} page={page}
                    onSearch={(v) => { setSearch(v); setPage(1); }} onPage={setPage} onOpen={setOpenSeller} />
                )}
                {active === "vendas" && data && <TransactionsSection range={range} />}
                {active === "suporte" && data && <SupportCenter isAdmin={false} hasSupportAccess={data.flags.viewSupport} />}
                {active === "comissao" && data && <CommissionSection data={data} range={range} />}
                {active === "pedidos" && data && <RequestsSection />}
              </Suspense>
            </div>
          </div>
        </main>
      </div>

      <SellerSheet sellerId={openSeller} portfolio={data} onClose={() => setOpenSeller(null)} onChanged={() => void qc.invalidateQueries({ queryKey: ["staff-portfolio"] })} />
    </div>
    </PlatformScopeProvider>
  );
}
