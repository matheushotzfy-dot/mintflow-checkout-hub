import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { AlertTriangle, Eye, EyeOff, Lock, Moon, ShieldAlert, Sun } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { useTheme } from "@/hooks/useTheme";
import { describeLoginFailure, validateLoginFields, type LoginFieldErrors } from "@/lib/adminLoginErrors";

interface FormProblem { message: string; locked: boolean }

/**
 * Entrada do painel da equipe (gerentes e funcionários), pela função `manager-login`. Ela responde 4xx/5xx com
 * `{ success:false, error, locked? }`; o corpo vem em `error.context` e é lido por `describeLoginFailure` (antes
 * qualquer falha, inclusive o bloqueio de 15 minutos, virava "credenciais inválidas").
 */
export default function ManagerLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { theme, toggleTheme } = useTheme();
  const dark = theme === "dark";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const clean = email.trim().toLowerCase();
    const invalid = validateLoginFields(clean, password);
    setFieldErrors(invalid);
    setProblem(null);
    if (invalid.email) { emailRef.current?.focus(); return; }
    if (invalid.password) { passwordRef.current?.focus(); return; }
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("manager-login", { body: { email: clean, password } });
      if (error) {
        const failure = await describeLoginFailure(error);
        setProblem({ message: failure.message, locked: failure.locked });
        if (!failure.locked) passwordRef.current?.select();
        return;
      }
      if (!data?.success || !data.access_token) {
        setProblem({ message: typeof data?.error === "string" ? data.error : "Não foi possível entrar.", locked: data?.locked === true });
        return;
      }
      const { error: sessionError } = await supabase.auth.setSession({ access_token: data.access_token, refresh_token: data.refresh_token });
      if (sessionError) { setProblem({ message: "A senha está certa, mas não foi possível abrir a sessão. Tente de novo.", locked: false }); return; }
      setPassword("");
      // Nada do que outra conta carregou neste navegador pode aparecer para quem acabou de entrar.
      queryClient.clear();
      toast.success("Bem-vindo ao painel da equipe.");
      navigate("/gerentes/dashboard");
    } finally {
      setLoading(false);
    }
  };

  const checkCaps = (e: React.KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState("CapsLock"));
  const Icon = problem?.locked ? ShieldAlert : AlertTriangle;

  return (
    <AuthFrame
      tag="equipe"
      right={(
        <button type="button" onClick={toggleTheme} aria-label={dark ? "Usar tema claro" : "Usar tema escuro"} title={dark ? "Tema claro" : "Tema escuro"} className="vza-icon-btn">
          {dark ? <Sun aria-hidden /> : <Moon aria-hidden />}
        </button>
      )}
    >
      <Helmet>
        <title>Equipe · CoinPag</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <div className="vza-flow">
        <div className="vza-heading">
          <h1 className="vza-title">Painel da equipe</h1>
          <p className="vza-sub">Para gerentes e funcionários. Use o e-mail e a senha que o dono criou para você.</p>
        </div>
        <form onSubmit={(e) => void submit(e)} noValidate className="vza-stack" aria-busy={loading}>
          {problem && (
            <div role="alert" data-tone="error" className="vza-notice">
              <Icon className="vza-notice-icon" aria-hidden /><div className="min-w-0 flex-1"><p>{problem.message}</p></div>
            </div>
          )}
          <div className="vza-field">
            <div className="vza-label-row"><label htmlFor="staff-email" className="vza-label">E-mail</label></div>
            <input ref={emailRef} id="staff-email" name="email" type="email" value={email} readOnly={loading} autoFocus autoComplete="username" autoCapitalize="none" spellCheck={false}
              onChange={(e) => { setEmail(e.target.value); if (fieldErrors.email) setFieldErrors((f) => ({ ...f, email: undefined })); }}
              placeholder="voce@empresa.com" aria-invalid={!!fieldErrors.email} aria-describedby={fieldErrors.email ? "staff-email-error" : undefined}
              className="vza-input" />
            {fieldErrors.email && <p id="staff-email-error" className="vza-error">{fieldErrors.email}</p>}
          </div>
          <div className="vza-field">
            <div className="vza-label-row"><label htmlFor="staff-password" className="vza-label">Senha</label></div>
            <div className="vza-control">
              <input ref={passwordRef} id="staff-password" name="password" type={show ? "text" : "password"} value={password} readOnly={loading} autoComplete="current-password"
                onChange={(e) => { setPassword(e.target.value); if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: undefined })); }}
                onKeyDown={checkCaps} onKeyUp={checkCaps} onBlur={() => setCaps(false)} placeholder="Sua senha"
                aria-invalid={!!fieldErrors.password} aria-describedby={[fieldErrors.password ? "staff-password-error" : "", caps ? "staff-caps" : ""].filter(Boolean).join(" ") || undefined}
                className="vza-input vza-input-trail" />
              <span className="vza-trailing">
                <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Ocultar senha" : "Mostrar senha"} aria-pressed={show} className="vza-eye">
                  {show ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                </button>
              </span>
            </div>
            {fieldErrors.password && <p id="staff-password-error" className="vza-error">{fieldErrors.password}</p>}
            {caps && <p id="staff-caps" className="vza-warn">Caps Lock está ligado.</p>}
          </div>
          <button type="submit" disabled={loading} className="vza-btn vza-btn-primary">
            {loading ? <span className="vza-spinner" aria-hidden /> : <Lock aria-hidden />}
            {loading ? "Entrando…" : "Entrar"}
          </button>
        </form>
        <dl className="vza-defs">
          <div><dt>Gerente</dt><dd>Os sellers da sua carteira, a sua comissão e os pedidos ao dono.</dd></div>
          <div><dt>Funcionário</dt><dd>Sellers, verificações, vendas e suporte da plataforma, conforme as permissões que o dono marcou.</dd></div>
        </dl>
        <p className="vza-fine">
          As tentativas de entrada ficam registradas e 5 senhas erradas em 15 minutos pausam o acesso. Esqueceu a senha? Peça ao dono para criar uma nova.
        </p>
      </div>
    </AuthFrame>
  );
}
