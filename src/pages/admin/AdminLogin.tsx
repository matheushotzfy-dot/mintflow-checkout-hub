import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { AlertTriangle, ArrowLeft, Eye, EyeOff, Lock, Moon, ShieldAlert, Sun } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { useTheme } from "@/hooks/useTheme";
import {
  describeLoginFailure,
  validateLoginFields,
  type LoginFieldErrors,
} from "@/lib/adminLoginErrors";

type Step = "credentials" | "code";

interface FormProblem {
  message: string;
  locked: boolean;
}

function ProblemAlert({ problem }: { problem: FormProblem }) {
  const Icon = problem.locked ? ShieldAlert : AlertTriangle;
  return (
    <div role="alert" data-tone="error" className="vza-notice">
      <Icon className="vza-notice-icon" aria-hidden />
      <div className="min-w-0 flex-1"><p>{problem.message}</p></div>
    </div>
  );
}

function FieldMessage({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return <p id={id} className="vza-error">{children}</p>;
}

export default function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const [step, setStep] = useState<Step>("credentials");
  const [tempToken, setTempToken] = useState("");
  const [code, setCode] = useState("");
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();

  const finishLogin = async (accessToken: string, refreshToken: string, role?: string) => {
    const { error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
    if (error) throw error;
    if (role === "employee") {
      toast.success("Bem-vindo ao painel da equipe.");
      navigate("/gerentes/dashboard");
      return;
    }
    toast.success("Bem-vindo ao painel administrativo.");
    navigate("/admin-matheus/dashboard");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const cleanEmail = email.trim().toLowerCase();
    const invalid = validateLoginFields(cleanEmail, password);
    setFieldErrors(invalid);
    setProblem(null);
    if (invalid.email) { emailRef.current?.focus(); return; }
    if (invalid.password) { passwordRef.current?.focus(); return; }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-login", {
        body: { email: cleanEmail, password },
      });
      if (error) {
        const failure = await describeLoginFailure(error);
        setProblem({ message: failure.message, locked: failure.locked });
        if (!failure.locked) passwordRef.current?.select();
        return;
      }
      if (!data?.success) {
        setProblem({ message: typeof data?.error === "string" ? data.error : "Não foi possível entrar.", locked: data?.locked === true });
        return;
      }
      if (data.requires2FA) {
        setTempToken(data.temp_token);
        setStep("code");
        setPassword("");
        toast.info("Enviamos um código para o seu e-mail.");
        return;
      }
      try {
        await finishLogin(data.access_token, data.refresh_token, data.role);
      } catch {
        setProblem({ message: "A senha está certa, mas não foi possível abrir a sessão. Tente de novo.", locked: false });
      }
    } finally {
      setLoading(false);
    }
  };

  const goBack = () => {
    setStep("credentials");
    setTempToken("");
    setCode("");
    setProblem(null);
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (!/^\d{6}$/.test(code)) { setProblem({ message: "Digite os 6 dígitos do código.", locked: false }); return; }
    setLoading(true);
    setProblem(null);
    try {
      const { data, error } = await supabase.functions.invoke("admin-2fa-verify", {
        body: { temp_token: tempToken, code },
      });
      if (error || !data?.success) {
        const failure = error
          ? await describeLoginFailure(error, "Código incorreto.")
          : { message: typeof data?.error === "string" ? data.error : "Código incorreto.", locked: false, restart: false };
        if (failure.restart) { goBack(); }
        setProblem({ message: failure.message, locked: failure.locked });
        setCode("");
        return;
      }
      try {
        await finishLogin(data.access_token, data.refresh_token, data.role);
      } catch {
        setProblem({ message: "O código está certo, mas não foi possível abrir a sessão. Tente de novo.", locked: false });
      }
    } finally {
      setLoading(false);
    }
  };

  const checkCaps = (e: React.KeyboardEvent<HTMLInputElement>) => {
    setCapsLock(e.getModifierState("CapsLock"));
  };

  const dark = theme === "dark";

  return (
    <AuthFrame
      tag="admin"
      right={(
        <button type="button" onClick={toggleTheme} aria-label={dark ? "Usar tema claro" : "Usar tema escuro"} title={dark ? "Tema claro" : "Tema escuro"} className="vza-icon-btn">
          {dark ? <Sun aria-hidden /> : <Moon aria-hidden />}
        </button>
      )}
    >
      <Helmet>
        <title>Administração, CoinPag</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>

      <div className="vza-flow">
        <div className="vza-heading">
          <h1 className="vza-title">{step === "credentials" ? "Entrar no painel" : "Digite o código"}</h1>
          <p className="vza-sub">
            {step === "credentials"
              ? "Acesso restrito à equipe. Use o e-mail e a senha da sua conta de administração."
              : <>Enviamos um código de 6 dígitos para <strong className="font-medium text-foreground">{email.trim().toLowerCase()}</strong>. Ele vale por 10 minutos.</>}
          </p>
        </div>

        {step === "credentials" ? (
          <form onSubmit={handleSubmit} noValidate className="vza-stack" aria-busy={loading}>
            {problem && <ProblemAlert problem={problem} />}

            <div className="vza-field">
              <div className="vza-label-row"><label htmlFor="admin-email" className="vza-label">E-mail</label></div>
              <input
                ref={emailRef}
                id="admin-email"
                name="email"
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); if (fieldErrors.email) setFieldErrors((f) => ({ ...f, email: undefined })); }}
                readOnly={loading}
                autoFocus
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="voce@empresa.com"
                aria-invalid={!!fieldErrors.email}
                aria-describedby={fieldErrors.email ? "admin-email-error" : undefined}
                className="vza-input"
              />
              <FieldMessage id="admin-email-error">{fieldErrors.email}</FieldMessage>
            </div>

            <div className="vza-field">
              <div className="vza-label-row"><label htmlFor="admin-password" className="vza-label">Senha</label></div>
              <div className="vza-control">
                <input
                  ref={passwordRef}
                  id="admin-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: undefined })); }}
                  onKeyDown={checkCaps}
                  onKeyUp={checkCaps}
                  onBlur={() => setCapsLock(false)}
                  readOnly={loading}
                  autoComplete="current-password"
                  placeholder="Sua senha"
                  aria-invalid={!!fieldErrors.password}
                  aria-describedby={[fieldErrors.password ? "admin-password-error" : "", capsLock ? "admin-caps" : ""].filter(Boolean).join(" ") || undefined}
                  className="vza-input vza-input-trail"
                />
                <span className="vza-trailing">
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    aria-pressed={showPassword}
                    className="vza-eye"
                  >
                    {showPassword ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                  </button>
                </span>
              </div>
              <FieldMessage id="admin-password-error">{fieldErrors.password}</FieldMessage>
              {capsLock && <p id="admin-caps" className="vza-warn">Caps Lock está ligado.</p>}
            </div>

            <button type="submit" disabled={loading} className="vza-btn vza-btn-primary">
              {loading ? <span className="vza-spinner" aria-hidden /> : <Lock aria-hidden />}
              {loading ? "Entrando…" : "Entrar"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerify} noValidate className="vza-stack" aria-busy={loading}>
            {problem && <ProblemAlert problem={problem} />}

            <div className="vza-field">
              <div className="vza-label-row"><label htmlFor="admin-code" className="vza-label">Código de 6 dígitos</label></div>
              <input
                id="admin-code"
                name="code"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                readOnly={loading}
                autoFocus
                autoComplete="one-time-code"
                placeholder="000000"
                className="vza-input vza-code"
              />
            </div>

            <button type="submit" disabled={loading || code.length !== 6} className="vza-btn vza-btn-primary">
              {loading && <span className="vza-spinner" aria-hidden />}
              {loading ? "Conferindo…" : "Confirmar"}
            </button>

            <p className="vza-alt">
              <button type="button" onClick={goBack} className="vza-link vza-back">
                <ArrowLeft aria-hidden />
                Voltar para o e-mail e a senha
              </button>
            </p>
          </form>
        )}

        <p className="vza-fine vza-fine-row">
          <Lock aria-hidden />
          As tentativas de entrada ficam registradas e erros seguidos pausam o acesso por 15 minutos.
        </p>
      </div>
    </AuthFrame>
  );
}
