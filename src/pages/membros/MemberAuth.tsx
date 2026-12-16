/**
 * Entrada do aluno: entrar, criar conta (com o e-mail da compra) e recuperar a senha por código.
 * O login passa pela função `gated-login` (limite de tentativas por e-mail); a recuperação reaproveita
 * `password-reset-request` + código de 6 dígitos, o mesmo fluxo do painel.
 */
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertTriangle, Eye, EyeOff, Info } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Seo } from "@/components/Seo";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { useMemberSkin } from "@/hooks/useMemberSkin";
import { friendlyError } from "@/lib/friendlyError";

type Mode = "login" | "register" | "recover-email" | "recover-code";

const HOME = "/membros-area";
/** Mesma regra de senha do painel: 8+ caracteres com maiúscula, minúscula e número. */
const PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
const PASSWORD_HINT = "Use 8 ou mais caracteres, com letra maiúscula, minúscula e número.";
const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

function PasswordField({ id, value, onChange, autoComplete, disabled, describedBy, labelText = "Senha" }: {
  id: string; value: string; onChange: (v: string) => void; autoComplete: string; disabled?: boolean; describedBy?: string; labelText?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="vza-field">
      <div className="vza-label-row"><label htmlFor={id} className="vza-label">{labelText}</label></div>
      <div className="vza-control">
        <input
          id={id} type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete} disabled={disabled} aria-describedby={describedBy} className="vza-input vza-input-trail"
        />
        <span className="vza-trailing">
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Ocultar senha" : "Mostrar senha"} aria-pressed={show} className="vza-eye">
            {show ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
          </button>
        </span>
      </div>
    </div>
  );
}

export default function MemberAuth() {
  useMemberSkin();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [mode, setMode] = useState<Mode>(params.get("modo") === "criar" ? "register" : "login");
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [checking, setChecking] = useState(true);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      if (data.session) navigate(HOME, { replace: true });
      else setChecking(false);
    });
    return () => { alive = false; };
  }, [navigate]);

  const go = (next: Mode) => {
    setMode(next); setError(""); setNotice(""); setPassword(""); setConfirm(""); setCode("");
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  const fail = (msg: string) => { setError(msg); setBusy(false); };

  const login = async () => {
    const { data, error: err } = await supabase.functions.invoke("gated-login", {
      body: { email: email.toLowerCase().trim(), password, scope: "member" },
    });
    if (err || !data?.success) return fail(data?.error || "E-mail ou senha incorretos.");
    const { error: sessionErr } = await supabase.auth.setSession({ access_token: data.access_token, refresh_token: data.refresh_token });
    if (sessionErr) return fail(friendlyError(sessionErr));
    navigate(HOME, { replace: true });
  };

  const register = async () => {
    if (!PASSWORD_RE.test(password)) return fail(PASSWORD_HINT);
    const { data, error: err } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: { emailRedirectTo: `${window.location.origin}${HOME}`, data: { full_name: name.trim() } },
    });
    if (err) {
      if (/already|registered/i.test(err.message)) { setMode("login"); setPassword(""); return fail("Este e-mail já tem conta. Entre com sua senha."); }
      if (/password|weak|pwned/i.test(err.message)) return fail("Escolha uma senha mais forte. " + PASSWORD_HINT);
      return fail(friendlyError(err, "Não foi possível criar a conta. Tente de novo."));
    }
    // E-mail já cadastrado: o Supabase devolve um usuário sem identidades em vez de erro.
    if (data.user && (data.user.identities?.length ?? 1) === 0) { setMode("login"); setPassword(""); return fail("Este e-mail já tem conta. Entre com sua senha."); }
    if (data.session) { navigate(HOME, { replace: true }); return; }
    setMode("login"); setPassword(""); setBusy(false);
    setNotice("Conta criada. Enviamos um link de confirmação para o seu e-mail. Depois de confirmar, é só entrar.");
  };

  const requestCode = async () => {
    // Resposta sempre genérica: não revela se o e-mail tem conta.
    await supabase.functions.invoke("password-reset-request", { body: { email: email.trim(), redirectTo: `${window.location.origin}${HOME}/login` } }).catch(() => undefined);
    setMode("recover-code"); setBusy(false);
    setNotice("Se este e-mail tiver conta, enviamos um código de 6 dígitos. Ele vale por pouco tempo.");
  };

  const resetPassword = async () => {
    if (!PASSWORD_RE.test(password)) return fail(PASSWORD_HINT);
    if (password !== confirm) return fail("As senhas não são iguais.");
    const { error: vErr } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "recovery" });
    if (vErr) return fail(/expired/i.test(vErr.message) ? "O código expirou. Peça um novo." : "Código incorreto. Confira o e-mail e tente de novo.");
    const { error: uErr } = await supabase.auth.updateUser({ password });
    if (uErr) return fail(/different|same/i.test(uErr.message) ? "Escolha uma senha diferente da anterior." : friendlyError(uErr));
    await supabase.auth.signOut({ scope: "others" }).catch(() => undefined);
    navigate(HOME, { replace: true });
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(""); setNotice("");
    if (!isEmail(email.trim())) return fail("Informe um e-mail válido.");
    if (mode === "register" && name.trim().length < 2) return fail("Informe seu nome.");
    if (mode === "login" && !password) return fail("Informe sua senha.");
    if (mode === "recover-code" && !/^\d{6,8}$/.test(code.trim())) return fail("Digite o código que chegou no seu e-mail.");
    setBusy(true);
    try {
      if (mode === "login") await login();
      else if (mode === "register") await register();
      else if (mode === "recover-email") await requestCode();
      else await resetPassword();
    } catch {
      fail("Sem conexão. Confira a internet e tente de novo.");
    }
  };

  if (checking) {
    return (
      <AuthFrame tag="área de membros">
        <div className="vza-status" role="status" aria-label="Carregando">
          <span className="vza-status-mark"><span className="vza-spinner" aria-hidden /></span>
        </div>
      </AuthFrame>
    );
  }

  const copy: Record<Mode, { title: string; sub: string; cta: string }> = {
    login: { title: "Entrar", sub: "Acesse seus cursos com o e-mail da compra.", cta: "Entrar" },
    register: { title: "Criar conta", sub: "Use o mesmo e-mail da compra para liberar seus cursos.", cta: "Criar conta" },
    "recover-email": { title: "Recuperar senha", sub: "Informe o e-mail da sua conta para receber um código.", cta: "Enviar código" },
    "recover-code": { title: "Nova senha", sub: "Digite o código do e-mail e escolha uma nova senha.", cta: "Salvar nova senha" },
  };
  const c = copy[mode];

  return (
    <AuthFrame
      tag="área de membros"
      footer={<><span>Seus cursos, aulas e certificados.</span><span className="vza-foot-links"><Link to="/">Voltar ao site</Link></span></>}
    >
      <Seo title="Área de membros — Entrar" description="Entre para assistir às aulas, baixar materiais e acompanhar seu progresso." path="/membros-area/login" noindex />
      <div className="vza-flow">
        <div className="vza-heading">
          <h1 ref={headingRef} tabIndex={-1} className="vza-title">{c.title}</h1>
          <p className="vza-sub">{c.sub}</p>
        </div>

        <form onSubmit={onSubmit} noValidate className="vza-stack" aria-busy={busy}>
          {mode === "register" && (
            <div className="vza-field">
              <div className="vza-label-row"><label htmlFor="ma-name" className="vza-label">Nome</label></div>
              <input id="ma-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" disabled={busy} className="vza-input" />
            </div>
          )}

          <div className="vza-field">
            <div className="vza-label-row"><label htmlFor="ma-email" className="vza-label">E-mail</label></div>
            <input
              id="ma-email" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)}
              autoComplete="email" autoCapitalize="none" spellCheck={false} disabled={busy || mode === "recover-code"} className="vza-input"
            />
          </div>

          {mode === "recover-code" && (
            <div className="vza-field">
              <div className="vza-label-row"><label htmlFor="ma-code" className="vza-label">Código</label></div>
              <input id="ma-code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} disabled={busy} className="vza-input vza-code" />
            </div>
          )}

          {(mode === "login" || mode === "register" || mode === "recover-code") && (
            <PasswordField
              id="ma-pass" value={password} onChange={setPassword} disabled={busy}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              describedBy={mode === "login" ? undefined : "ma-pass-hint"}
              labelText={mode === "recover-code" ? "Nova senha" : "Senha"}
            />
          )}
          {mode !== "login" && mode !== "recover-email" && <p id="ma-pass-hint" className="vza-hint" style={{ marginTop: -8 }}>{PASSWORD_HINT}</p>}
          {mode === "recover-code" && <PasswordField id="ma-confirm" value={confirm} onChange={setConfirm} disabled={busy} autoComplete="new-password" labelText="Repita a nova senha" />}

          {mode === "login" && (
            <p className="vza-alt" style={{ textAlign: "right", marginTop: -6 }}>
              <button type="button" onClick={() => go("recover-email")} className="vza-link">Esqueci minha senha</button>
            </p>
          )}

          <div aria-live="polite" className="empty:hidden">
            {error && (
              <div role="alert" data-tone="error" className="vza-notice">
                <AlertTriangle className="vza-notice-icon" aria-hidden /><div className="min-w-0 flex-1"><p>{error}</p></div>
              </div>
            )}
            {!error && notice && (
              <div data-tone="info" className="vza-notice">
                <Info className="vza-notice-icon" aria-hidden /><div className="min-w-0 flex-1"><p>{notice}</p></div>
              </div>
            )}
          </div>

          <button type="submit" disabled={busy} className="vza-btn vza-btn-primary">
            {busy && <span className="vza-spinner" aria-hidden />}
            {c.cta}
          </button>
        </form>

        <div className="vza-stack" style={{ gap: 8 }}>
          {mode === "login" && <p className="vza-alt">Primeiro acesso? <button type="button" onClick={() => go("register")} className="vza-link">Crie sua conta</button></p>}
          {mode === "register" && <p className="vza-alt">Já tem conta? <button type="button" onClick={() => go("login")} className="vza-link">Entrar</button></p>}
          {(mode === "recover-email" || mode === "recover-code") && <p className="vza-alt"><button type="button" onClick={() => go("login")} className="vza-link">Voltar para entrar</button></p>}
          {mode === "recover-code" && <p className="vza-alt"><button type="button" onClick={() => go("recover-email")} className="vza-link">Pedir um novo código</button></p>}
        </div>
      </div>
    </AuthFrame>
  );
}
