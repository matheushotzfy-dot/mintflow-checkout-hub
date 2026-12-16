import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { AlertCircle, BarChart3, Eye, EyeOff, Loader2, Lock, LogOut, Moon, Send, Sun } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { signInSeller } from "@/features/auth/authApi";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { useSellerSkin } from "@/hooks/useSellerSkin";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { VetzPayLogo } from "@/components/VetzPayLogo";
import { FinancialMetricsPanel } from "@/features/admin-finance/FinancialMetricsPanel";
import { StaffRequestForm } from "@/features/staff/StaffRequestForm";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { ConsoleBrand, ConsoleCrumb, ConsoleIconButton, ConsoleLink, ConsoleMe } from "@/components/admin/ConsoleChrome";
import "@/styles/vz-admin.css";
import { validateLoginFields, type LoginFieldErrors } from "@/lib/adminLoginErrors";
import { cn } from "@/lib/utils";

type Tab = "metrics" | "requests";

/** Área do sócio: métricas da plataforma (só leitura) e pedidos ao dono. Sem acesso a contas de sellers. */
export default function PartnerPanel() {
  useSellerSkin();
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const { theme, toggleTheme } = useTheme();
  const dark = theme === "dark";
  const [role, setRole] = useState<"checking" | "ok" | "denied" | "failed">("checking");
  const [tab, setTab] = useState<Tab>("metrics");

  useEffect(() => {
    if (!user) { setRole("checking"); return; }
    let off = false;
    void supabase.rpc("current_user_has_role", { _role: "partner" }).then(({ data, error }) => {
      if (off) return;
      setRole(error ? "failed" : data === true ? "ok" : "denied");
    });
    return () => { off = true; };
  }, [user]);

  useEffect(() => {
    document.documentElement.classList.add("vp-admin");
    return () => document.documentElement.classList.remove("vp-admin");
  }, []);

  const signOut = async () => { await supabase.auth.signOut(); qc.clear(); };

  const themeButton = (
    <ConsoleIconButton framed onClick={toggleTheme} aria-label={dark ? "Usar tema claro" : "Usar tema escuro"} title={dark ? "Tema claro" : "Tema escuro"}>
      {dark ? <Sun aria-hidden /> : <Moon aria-hidden />}
    </ConsoleIconButton>
  );
  const head = (
    <Helmet>
      <title>Sócio · VetzPay</title>
      <meta name="robots" content="noindex,nofollow" />
    </Helmet>
  );

  if (loading || (user && role === "checking")) {
    return <div className="vzad-wait" role="status">{head}<Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-label="Carregando" /></div>;
  }

  if (!user) return <PartnerLogin head={head} themeButton={themeButton} />;

  if (role === "denied" || role === "failed") {
    return (
      <div className="vzad-wait">
        {head}
        <div role="alert" className="vzad-wait-box">
          <VetzPayLogo size={36} />
          <p className="text-[17px] font-semibold tracking-[-0.02em] text-foreground">{role === "failed" ? "Não deu para confirmar seu acesso" : "Esta conta não é de sócio"}</p>
          <p>{role === "failed" ? "Costuma ser a conexão. Tente de novo." : "Entre com a conta de sócio ou fale com o dono."}</p>
          <div className="vzad-wait-actions"><button type="button" className="vzad-btn" onClick={() => void signOut()}>Sair</button></div>
        </div>
      </div>
    );
  }

  const tabs: { id: Tab; label: string; icon: typeof BarChart3 }[] = [
    { id: "metrics", label: "Métricas", icon: BarChart3 },
    { id: "requests", label: "Pedidos ao dono", icon: Send },
  ];

  const current = tabs.find((t) => t.id === tab) ?? tabs[0];

  return (
    <div className="admin-frame vzad-frame">
      {head}
      {/* Computador: lista de seções ao lado. Celular: as duas seções numa linha abaixo do topo. */}
      <aside aria-label="Menu da área do sócio" className="vzad-side hidden xl:flex">
        <div className="vzad-side-head"><ConsoleBrand tag="sócio" /></div>
        <nav aria-label="Seções" className="vzad-side-nav">
          <p className="vzad-group">Área do sócio</p>
          <ul className="vzad-side-list">
            {tabs.map((t) => (
              <li key={t.id}><ConsoleLink icon={t.icon} label={t.label} active={tab === t.id} onClick={() => setTab(t.id)} /></li>
            ))}
          </ul>
          <p className="vzad-side-note">Só leitura das métricas da plataforma. Contas de sellers ficam com a equipe.</p>
        </nav>
      </aside>
      <div className="vzad-col">
        <header className="vzad-top">
          <span className="xl:hidden"><VetzPayLogo size={26} /></span>
          <ConsoleCrumb section="Sócio" page={current.label} />
          <div className="vzad-top-right">
            <ConsoleIconButton onClick={toggleTheme} aria-label={dark ? "Usar tema claro" : "Usar tema escuro"} title={dark ? "Tema claro" : "Tema escuro"}>
              {dark ? <Sun aria-hidden /> : <Moon aria-hidden />}
            </ConsoleIconButton>
            <ConsoleMe title="Sócio" subtitle="Métricas e pedidos" />
            <ConsoleIconButton onClick={() => void signOut()} aria-label="Sair" title="Sair"><LogOut aria-hidden /></ConsoleIconButton>
          </div>
        </header>
        <nav aria-label="Seções" className="vzad-subnav xl:hidden">
          {tabs.map((t) => (
            <button key={t.id} type="button" onClick={() => setTab(t.id)} aria-current={tab === t.id ? "page" : undefined}>
              <t.icon aria-hidden /><span>{t.label}</span>
            </button>
          ))}
        </nav>
        <main className="admin-shell vzad-main scrollbar-thin" data-admin-content>
          <div className="vzad-page admin-fluid">
            <div className="vzad-page-inner">
              {tab === "metrics" ? <FinancialMetricsPanel allowSellerFilter={false} /> : (
                <div className="space-y-6">
                  <AdminPageHeader title="Pedidos ao dono" subtitle="Peça ao dono o que precisa de decisão dele. Você acompanha a resposta aqui." />
                  <StaffRequestForm />
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

function PartnerLogin({ head, themeButton }: { head: React.ReactNode; themeButton: React.ReactNode }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<LoginFieldErrors>({});
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const clean = email.trim().toLowerCase();
    const invalid = validateLoginFields(clean, password);
    setErrors(invalid); setProblem(null);
    if (invalid.email || invalid.password) return;
    setBusy(true);
    // Mesma porta do login do vendedor: limite de tentativas por e-mail e IP, conta bloqueada/congelada barrada e registro do acesso.
    const result = await signInSeller(clean, password);
    setBusy(false);
    if (!result.ok) setProblem(result.message);
  };

  return (
    <div className="admin-frame vzad-auth">
      {head}
      <header className="vzad-auth-top">
        <ConsoleBrand tag="sócio" />
        {themeButton}
      </header>
      <main className="flex flex-1 items-start justify-center px-5 pb-16 pt-[clamp(24px,12vh,128px)]">
        <div className="w-full max-w-[420px]">
          <h1 className="text-[26px] font-semibold leading-[1.15] tracking-[-0.025em] text-foreground">Área do sócio</h1>
          <p className="mb-6 mt-2 text-[14px] leading-relaxed text-muted-foreground">Métricas da plataforma e pedidos ao dono.</p>
          <div className="vzad-auth-card">
            <form onSubmit={(e) => void submit(e)} noValidate className="space-y-4" aria-busy={busy}>
              {problem && (
                <div role="alert" className="vzad-alert !mb-0 !justify-start text-[13px]">
                  <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden /><span>{problem}</span>
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="p-email" className="text-[13px] font-medium text-foreground">E-mail</Label>
                <input id="p-email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@empresa.com"
                  aria-invalid={!!errors.email} className="vzad-input h-11 w-full px-3 text-[14px]" />
                {errors.email && <p className="text-[12.5px] font-medium text-destructive">{errors.email}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-pass" className="text-[13px] font-medium text-foreground">Senha</Label>
                <div className="relative">
                  <input id="p-pass" type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Sua senha"
                    aria-invalid={!!errors.password} className="vzad-input h-11 w-full px-3 pr-11 text-[14px]" />
                  <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Ocultar senha" : "Mostrar senha"} aria-pressed={show} className="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center text-muted-foreground">
                    {show ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
                  </button>
                </div>
                {errors.password && <p className="text-[12.5px] font-medium text-destructive">{errors.password}</p>}
              </div>
              <Button type="submit" disabled={busy} className="h-11 w-full text-[14px] font-semibold shadow-none">
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <Lock className="mr-2 h-4 w-4" aria-hidden />}{busy ? "Entrando…" : "Entrar"}
              </Button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
