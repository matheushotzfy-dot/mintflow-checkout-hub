import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, CheckCircle2, KeyRound } from "lucide-react";
import { completePasswordReset, requestRecoveryCode } from "./authApi";
import {
  normalizeEmail, validateEmail, validatePassword, validatePasswordConfirmation,
} from "./authModel";
import {
  AuthHeading, FormNotice, PasswordField, PasswordHelp, Spinner, TextField, linkButtonClass, primaryButtonClass,
  useCountdown,
} from "./fields";

export const RESEND_SECONDS = 30;
export const CODE_LENGTH = 6;

export type RecoveryStage = "email" | "code" | "done";
type Stage = RecoveryStage;

interface RecoveryFlowProps {
  initialEmail?: string;
  /** Volta ao login; `email` leva o e-mail digitado para o campo do login e `changed` diz que a senha acabou de ser trocada. */
  onBack: (email?: string, changed?: boolean) => void;
  /** Avisa a etapa atual (o painel ao lado acende a etapa certa). */
  onStageChange?: (stage: RecoveryStage) => void;
}

export function RecoveryFlow({ initialEmail = "", onBack, onStageChange }: RecoveryFlowProps) {
  const [stage, setStage] = useState<Stage>("email");
  useEffect(() => { onStageChange?.(stage); }, [stage, onStageChange]);
  const [email, setEmail] = useState(initialEmail);
  const [emailError, setEmailError] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [resentAt, setResentAt] = useState(false);

  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ code?: string; password?: string; confirmation?: string }>({});
  const [resetError, setResetError] = useState("");
  const [saving, setSaving] = useState(false);

  const busy = useRef(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const cooldown = useCountdown();

  const goToCode = () => {
    setEmail((current) => normalizeEmail(current));
    setStage("code");
    setCode("");
    setFieldErrors({});
    setResetError("");
    requestAnimationFrame(() => codeRef.current?.focus());
  };

  /** Pede o código (primeira vez ou reenvio). */
  const sendCode = async (resend: boolean) => {
    const problem = validateEmail(email);
    setEmailError(problem);
    if (problem) { emailRef.current?.focus(); return; }
    if (busy.current) return;
    busy.current = true;
    setSending(true);
    setSendError("");
    const result = await requestRecoveryCode(email);
    busy.current = false;
    setSending(false);
    if (!result.ok) {
      setSendError(result.message);
      return;
    }
    setEmail(normalizeEmail(email));
    cooldown.start(RESEND_SECONDS);
    setResentAt(resend);
    if (!resend) goToCode();
  };

  const handleEmailSubmit = (event: FormEvent) => {
    event.preventDefault();
    void sendCode(false);
  };

  const handleResetSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy.current) return;
    const errors = {
      code: code.length === CODE_LENGTH ? undefined : `Digite os ${CODE_LENGTH} números do código.`,
      password: validatePassword(password) || undefined,
      confirmation: validatePasswordConfirmation(password, confirmation) || undefined,
    };
    setFieldErrors(errors);
    setResetError("");
    if (errors.code || errors.password || errors.confirmation) {
      (errors.code ? codeRef : errors.password ? passwordRef : confirmRef).current?.focus();
      return;
    }
    busy.current = true;
    setSaving(true);
    const result = await completePasswordReset({ email, code, password });
    busy.current = false;
    setSaving(false);
    if (result.ok) {
      setPassword("");
      setConfirmation("");
      setStage("done");
      return;
    }
    if (result.kind === "code") setFieldErrors({ code: result.message });
    else if (result.kind === "password") setFieldErrors({ password: result.message });
    else setResetError(result.message);
  };

  /* ───────── 3. pronto ───────── */
  if (stage === "done") {
    return (
      <div className="vza-flow">
        <AuthHeading title="Senha alterada" sub="A conta já está protegida pela nova senha." />
        <div className="vza-stack">
          <div className="vza-mailbox" data-tone="success" role="status">
            <CheckCircle2 aria-hidden="true" />
            <p>Por segurança, todos os aparelhos foram desconectados. Entre de novo com a nova senha.</p>
          </div>
          <button type="button" onClick={() => onBack(email, true)} className={primaryButtonClass}>Entrar</button>
        </div>
      </div>
    );
  }

  /* ───────── 2. código + nova senha ───────── */
  if (stage === "code") {
    return (
      <div className="vza-flow">
        <AuthHeading title="Criar nova senha" sub="Digite o código que enviamos e escolha a nova senha." />
        <form onSubmit={handleResetSubmit} noValidate className="vza-stack" aria-label="Criar nova senha">
          <div className="vza-mailbox">
            <KeyRound aria-hidden="true" />
            <p>
              Se <strong className="[overflow-wrap:anywhere]">{email}</strong> tiver conta, o código chega nesse e-mail. Confira também o spam.
            </p>
          </div>

          <TextField
            ref={codeRef}
            id="recovery-code"
            label="Código de verificação"
            value={code}
            onChange={(e) => { setCode(e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH)); if (fieldErrors.code) setFieldErrors((p) => ({ ...p, code: undefined })); }}
            error={fieldErrors.code}
            placeholder="000000"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={CODE_LENGTH}
            className="vza-code"
          />

          <div>
            <PasswordField
              ref={passwordRef}
              id="recovery-password"
              label="Nova senha"
              value={password}
              onChange={(e) => { setPassword(e.target.value); if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined })); }}
              error={fieldErrors.password}
              placeholder="Crie uma senha forte"
              autoComplete="new-password"
              maxLength={128}
              visible={showPassword}
              onToggleVisible={() => setShowPassword((v) => !v)}
            />
            <PasswordHelp password={password} />
          </div>

          <PasswordField
            ref={confirmRef}
            id="recovery-confirm"
            label="Confirmar nova senha"
            value={confirmation}
            onChange={(e) => { setConfirmation(e.target.value); if (fieldErrors.confirmation) setFieldErrors((p) => ({ ...p, confirmation: undefined })); }}
            error={fieldErrors.confirmation}
            placeholder="Digite de novo"
            autoComplete="new-password"
            maxLength={128}
            visible={showPassword}
            onToggleVisible={() => setShowPassword((v) => !v)}
          />

          {resetError && <FormNotice tone="error">{resetError}</FormNotice>}
          {sendError && <FormNotice tone="error">{sendError}</FormNotice>}
          {resentAt && !sendError && cooldown.seconds > 0 && <FormNotice tone="info">Pedimos um novo código. Use o mais recente.</FormNotice>}

          <button type="submit" disabled={saving} className={primaryButtonClass}>
            {saving ? <><Spinner />Alterando…</> : "Alterar senha"}
          </button>

          <div className="vza-split-links">
            <button type="button" disabled={sending || cooldown.seconds > 0} onClick={() => void sendCode(true)} className={linkButtonClass}>
              {sending ? "Enviando…" : cooldown.seconds > 0 ? `Reenviar código em ${cooldown.seconds} s` : "Reenviar código"}
            </button>
            <button type="button" onClick={() => { setStage("email"); setSendError(""); setResentAt(false); }} className={linkButtonClass}>
              Usar outro e-mail
            </button>
          </div>
        </form>
      </div>
    );
  }

  /* ───────── 1. e-mail ───────── */
  return (
    <div className="vza-flow">
      <AuthHeading title="Recuperar acesso" sub="Enviamos um código de 6 números para o e-mail da conta." />
      <form onSubmit={handleEmailSubmit} noValidate className="vza-stack" aria-label="Recuperar acesso">
        <TextField
          ref={emailRef}
          id="recovery-email"
          label="E-mail da conta"
          type="email"
          value={email}
          onChange={(e) => { setEmail(e.target.value); if (emailError) setEmailError(""); }}
          error={emailError}
          placeholder="voce@empresa.com"
          autoComplete="username"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
        />

        {sendError && (
          <FormNotice
            tone="error"
            actions={!validateEmail(email) ? (
              <button type="button" onClick={goToCode} className={linkButtonClass}>Já tenho o código</button>
            ) : undefined}
          >
            {sendError}
          </FormNotice>
        )}

        <button type="submit" disabled={sending} className={primaryButtonClass}>
          {sending ? <><Spinner />Enviando…</> : "Enviar código"}
        </button>
      </form>
      <p className="vza-alt">
        <button type="button" onClick={() => onBack(normalizeEmail(email))} className={`${linkButtonClass} vza-back`}>
          <ArrowLeft aria-hidden="true" />Voltar para o login
        </button>
      </p>
    </div>
  );
}
