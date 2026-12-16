/**
 * Auth — entrada, cadastro e recuperação de senha.
 * Desenho CoinPag: coluna do formulário à esquerda e, no computador, um painel técnico à direita (`AuthConsole`).
 * A lógica de cada fluxo mora em `src/features/auth/` (`LoginForm`, `SignupFlow`, `RecoveryFlow`);
 * aqui ficam só o modo da tela, o endereço (`?mode=signup`) e a moldura. Estilo em `src/styles/vz-auth.css` (prefixo `vza-`).
 * @module Auth
 */

import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Lock, Moon, Sun } from "lucide-react";
import { CoinPagLogo } from "@/components/CoinPagLogo";
import { Seo } from "@/components/Seo";
import { useTheme } from "@/hooks/useTheme";
import { AuthConsole } from "@/features/auth/AuthConsole";
import { LoginForm, type LoginNotice } from "@/features/auth/LoginForm";
import { RecoveryFlow, type RecoveryStage } from "@/features/auth/RecoveryFlow";
import { SignupFlow } from "@/features/auth/SignupFlow";
import type { AccountPreview } from "@/features/auth/authModel";
import "@/styles/vz-auth.css";

type Mode = "login" | "signup" | "recovery";

const SEO: Record<Mode, { title: string; description: string }> = {
  login: {
    title: "Entrar — CoinPag",
    description: "Acesse o painel da sua conta CoinPag: cobranças Pix, vendas, saques e webhooks.",
  },
  signup: {
    title: "Criar conta — CoinPag",
    description: "Crie sua conta CoinPag e receba por Pix com checkout, links de pagamento e webhooks assinados.",
  },
  recovery: {
    title: "Recuperar acesso — CoinPag",
    description: "Recupere o acesso à sua conta CoinPag com um código enviado por e-mail.",
  },
};

export default function Auth() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const [mode, setMode] = useState<Mode>(() => (searchParams.get("mode") === "signup" ? "signup" : "login"));
  // E-mail e aviso que passam de um fluxo para o outro (ex.: depois de trocar a senha, o login já vem com o e-mail).
  const [carry, setCarry] = useState<{ email: string; notice: LoginNotice | null }>({ email: "", notice: null });
  const modeChanged = useRef(false);
  const [signupStep, setSignupStep] = useState(1);
  const [preview, setPreview] = useState<AccountPreview | null>(null);
  const [recoveryStage, setRecoveryStage] = useState<RecoveryStage>("email");

  const go = (next: Mode, email = "", notice: LoginNotice | null = null) => {
    modeChanged.current = true;
    setCarry({ email, notice });
    setMode(next);
    setSearchParams(next === "signup" ? { mode: "signup" } : {}, { replace: true });
  };

  // Ao trocar de tela por clique, o foco vai para o título novo (leitor de tela e teclado); na abertura da página, não.
  useEffect(() => {
    if (!modeChanged.current) return undefined;
    const frame = requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-auth-heading]")?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [mode]);

  const seo = SEO[mode];
  const dark = theme === "dark";

  return (
    <div className="vza vza-page" data-mode={mode}>
      <Seo title={seo.title} description={seo.description} path="/auth" />

      <div role="main" className="vza-main">
        <header className="vza-top">
          <a href="/" className="vza-brand" aria-label="CoinPag, página inicial">
            <CoinPagLogo size={26} withWordmark />
          </a>
          <button type="button" onClick={toggleTheme} className="vza-icon-btn" aria-label={dark ? "Usar tema claro" : "Usar tema escuro"} title={dark ? "Tema claro" : "Tema escuro"}>
            {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
          </button>
        </header>

        <div className="vza-stage">
          <div className="vza-col" key={mode}>
            {mode === "login" && (
              <LoginForm
                initialEmail={carry.email}
                notice={carry.notice}
                onSuccess={() => navigate("/dashboard", { replace: true })}
                onCreateAccount={() => go("signup")}
                onRecover={(email) => go("recovery", email)}
              />
            )}
            {mode === "signup" && (
              <SignupFlow
                onStepChange={setSignupStep}
                onPreviewChange={setPreview}
                onSuccess={() => navigate("/dashboard", { replace: true })}
                onLogin={(email, notice) => go("login", email ?? "", notice ?? null)}
                onRecover={(email) => go("recovery", email)}
              />
            )}
            {mode === "recovery" && (
              <RecoveryFlow
                initialEmail={carry.email}
                onStageChange={setRecoveryStage}
                onBack={(email, changed) => go("login", email ?? "", changed ? { tone: "success", message: "Senha alterada. Entre com a nova senha." } : null)}
              />
            )}
          </div>
        </div>

        <footer className="vza-foot">
          <span className="vza-foot-lock"><Lock aria-hidden="true" />Conexão protegida (HTTPS)</span>
          <span className="vza-foot-links">
            <a href="/termos-de-uso" target="_blank" rel="noopener noreferrer">Termos de Uso</a>
            <a href="/politica-de-privacidade" target="_blank" rel="noopener noreferrer">Privacidade</a>
            <a href="/status" target="_blank" rel="noopener noreferrer">Status</a>
          </span>
        </footer>
      </div>

      <div className="vza-side-slot">
        <AuthConsole mode={mode} step={signupStep} preview={preview} recoveryStage={recoveryStage} />
      </div>
    </div>
  );
}
