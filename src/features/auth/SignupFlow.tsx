import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Building2, Check, Mail, Shield, User } from "lucide-react";
import { toast } from "sonner";
import {
  requestSignup, resendSignupEmail, signInSeller, type SignupFailureKind,
} from "./authApi";
import {
  AFTER_SIGNUP, EMPTY_SIGNUP, PASSWORD_MAX, REFERRAL_OPTIONS, REVENUE_OPTIONS, SEGMENT_OPTIONS, SIGNUP_STEPS, TOTAL_STEPS, ACCOUNT_TYPE_OPTIONS,
  buildAccountPreview, buildSignupRequest, fieldsOfStep, firstInvalidStep, formatDocument, formatPhone, normalizeEmail, stepErrors, suggestEmail,
  summarySections, type AccountPreview, type SignupField, type SignupForm,
} from "./authModel";
import {
  AuthHeading, ChoiceGroup, FormNotice, PasswordField, PasswordHelp, Spinner, TextField,
  linkButtonClass, primaryButtonClass, secondaryButtonClass, useCountdown, type Choice,
} from "./fields";
import type { LoginNotice } from "./LoginForm";

export const VERIFY_RESEND_SECONDS = 60;

type Phase = "form" | "creating" | "signing-in" | "verify";

interface SignupFlowProps {
  /** Avisa o passo atual (o painel ao lado muda o texto com ele). */
  onStepChange?: (step: number) => void;
  /** Prévia da conta para o painel ao lado (dados mascarados; a senha só como força). */
  onPreviewChange?: (preview: AccountPreview) => void;
  onSuccess: () => void;
  onLogin: (email?: string, notice?: LoginNotice) => void;
  onRecover: (email: string) => void;
}

const ACCOUNT_CHOICES: Choice[] = ACCOUNT_TYPE_OPTIONS.map((o) => ({
  ...o,
  icon: o.value === "cnpj" ? <Building2 aria-hidden="true" /> : <User aria-hidden="true" />,
}));

export function SignupFlow({ onStepChange, onPreviewChange, onSuccess, onLogin, onRecover }: SignupFlowProps) {
  const [form, setForm] = useState<SignupForm>(EMPTY_SIGNUP);
  const [step, setStep] = useState(1);
  const [touched, setTouched] = useState<Partial<Record<SignupField, boolean>>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [phase, setPhase] = useState<Phase>("form");
  const [failure, setFailure] = useState<{ kind: SignupFailureKind; message: string } | null>(null);
  const [resend, setResend] = useState<{ tone: "info" | "error"; text: string } | null>(null);
  const [resending, setResending] = useState(false);
  // Quem toca em "Editar" na revisão volta direto para a revisão depois de corrigir.
  const [returnToReview, setReturnToReview] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);
  const failureRef = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const firstRender = useRef(true);
  const cooldown = useCountdown();

  const errors = stepErrors(step, form);
  const shown = (field: SignupField): string | undefined => (touched[field] ? errors[field] : undefined);
  const touch = (fields: SignupField[]) =>
    setTouched((current) => ({ ...current, ...Object.fromEntries(fields.map((f) => [f, true])) }));
  const set = <K extends SignupField>(key: K, value: SignupForm[K]) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => { onStepChange?.(step); }, [step, onStepChange]);
  const preview = useMemo(() => buildAccountPreview(form, step, phase === "verify"), [form, step, phase]);
  useEffect(() => { onPreviewChange?.(preview); }, [preview, onPreviewChange]);

  // Cada passo novo leva o foco ao primeiro campo (ou ao título, na revisão), para teclado e leitor de tela.
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    const target = formRef.current?.querySelector<HTMLElement>("[data-autofocus]")
      ?? document.querySelector<HTMLElement>("[data-auth-heading]");
    target?.focus();
  }, [step]);

  useEffect(() => {
    if (phase === "verify") document.querySelector<HTMLElement>("[data-auth-heading]")?.focus();
  }, [phase]);

  // O erro do envio fica embaixo do formulário: traz para a tela quando aparece.
  useEffect(() => {
    if (failure) failureRef.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [failure]);

  const focusField = (field: SignupField) => {
    const element = formRef.current?.querySelector<HTMLElement>(`#su-${field}`);
    if (!element) return;
    (element.tagName === "FIELDSET" ? element.querySelector<HTMLElement>("input") : element)?.focus();
  };

  const chooseAccountType = (value: string) => {
    const type = value === "cnpj" ? "cnpj" : "cpf";
    setForm((current) => (current.accountType === type ? current : { ...current, accountType: type, document: "", companyName: "" }));
    setTouched((current) => ({ ...current, document: false, companyName: false }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy.current || phase !== "form") return;

    const current = stepErrors(step, form);
    const invalid = Object.keys(current) as SignupField[];
    if (invalid.length) {
      touch(invalid);
      focusField(invalid[0]);
      return;
    }
    if (step < TOTAL_STEPS) {
      setStep(returnToReview ? TOTAL_STEPS : step + 1);
      setReturnToReview(false);
      return;
    }

    // Última conferência do formulário inteiro antes de falar com o servidor.
    const badStep = firstInvalidStep(form);
    if (badStep) {
      touch(fieldsOfStep(badStep, form.accountType));
      setStep(badStep);
      return;
    }

    busy.current = true;
    setFailure(null);
    setPhase("creating");
    const result = await requestSignup(buildSignupRequest(form));
    if (!result.ok) {
      busy.current = false;
      setPhase("form");
      setFailure({ kind: result.kind, message: result.message });
      return;
    }
    if (result.requireVerification) {
      busy.current = false;
      cooldown.start(VERIFY_RESEND_SECONDS);
      setPhase("verify");
      return;
    }

    // Confirmação de e-mail desligada: a conta já nasce ativa e a pessoa entra direto.
    setPhase("signing-in");
    const login = await signInSeller(form.email, form.password);
    busy.current = false;
    if (login.ok) {
      toast.success("Conta criada. Bem-vindo!");
      onSuccess();
      return;
    }
    const email = normalizeEmail(form.email);
    onLogin(email, login.kind === "invalid"
      ? { tone: "info", message: "Sua conta foi criada, mas não conseguimos entrar sozinhos. Se este e-mail já tinha conta, use a senha dela ou recupere o acesso." }
      : { tone: "success", message: "Conta criada. Entre com seu e-mail e a senha que você acabou de criar." });
  };

  const handleResend = async () => {
    if (resending || cooldown.seconds > 0) return;
    setResending(true);
    setResend(null);
    const result = await resendSignupEmail(form.email);
    setResending(false);
    if (result.ok) {
      cooldown.start(VERIFY_RESEND_SECONDS);
      setResend({ tone: "info", text: "Enviamos o e-mail de novo. Confira também o spam." });
    } else {
      setResend({ tone: "error", text: result.message });
    }
  };

  /* ───────── confirme seu e-mail ───────── */
  if (phase === "verify") {
    const email = normalizeEmail(form.email);
    return (
      <div className="vza-flow">
        <AuthHeading title="Confirme seu e-mail" sub="A conta foi criada. Falta ativar pelo link que enviamos." />
        <div className="vza-mailbox">
          <Mail aria-hidden="true" />
          <p>
            Enviamos o link para <strong className="[overflow-wrap:anywhere]">{email}</strong>. Se não encontrar, olhe o spam.
          </p>
        </div>
        <ol className="vza-seq" aria-label="O que vem agora">
          <li><span aria-hidden="true">1</span><p>Abra o e-mail e clique no link de confirmação.</p></li>
          <li><span aria-hidden="true">2</span><p>Entre com o e-mail e a senha que você acabou de criar.</p></li>
          <li><span aria-hidden="true">3</span><p>No painel, envie os documentos e monte o primeiro produto.</p></li>
        </ol>
        <div className="vza-stack">
          {resend && <FormNotice tone={resend.tone}>{resend.text}</FormNotice>}
          <button type="button" onClick={() => onLogin(email)} className={primaryButtonClass}>Já confirmei, entrar</button>
          <button type="button" disabled={resending || cooldown.seconds > 0} onClick={() => void handleResend()} className={secondaryButtonClass}>
            {resending ? "Enviando…" : cooldown.seconds > 0 ? `Reenviar e-mail em ${cooldown.seconds} s` : "Reenviar e-mail"}
          </button>
        </div>
        <p className="vza-alt">
          E-mail errado?{" "}
          <button type="button" onClick={() => { setPhase("form"); setStep(1); }} className={linkButtonClass}>Corrigir e-mail</button>
        </p>
      </div>
    );
  }

  const heading = SIGNUP_STEPS[step - 1];
  const working = phase !== "form";
  const emailSuggestion = touched.email ? suggestEmail(form.email) : null;
  const isCompany = form.accountType === "cnpj";
  const last = step === TOTAL_STEPS;

  return (
    <div className="vza-flow">
      {/* Etapas: quatro trechos de uma linha só. Etapa feita vira botão para voltar a ela; a atual fica acesa. */}
      <nav className="vza-steps" aria-label="Etapas do cadastro">
        <ol>
          {SIGNUP_STEPS.map((s, index) => {
            const n = index + 1;
            const state = n < step ? "done" : n === step ? "current" : "todo";
            return (
              <li key={s.tag} data-state={state} aria-current={state === "current" ? "step" : undefined}>
                {state === "done" ? (
                  <button type="button" disabled={working} aria-label={`Voltar para ${s.tag}`} onClick={() => { setReturnToReview(false); setStep(n); }}>
                    <span className="vza-step-line" aria-hidden="true" />
                    <span className="vza-step-name"><Check aria-hidden="true" />{s.tag}</span>
                  </button>
                ) : (
                  <span className="vza-step-static">
                    <span className="vza-step-line" aria-hidden="true" />
                    <span className="vza-step-name">{s.tag}</span>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        <p className="sr-only">Passo {step} de {TOTAL_STEPS}: {heading.tag}</p>
      </nav>

      <AuthHeading title={heading.title} sub={heading.sub} />

      <form ref={formRef} onSubmit={handleSubmit} noValidate aria-label={`Cadastro, passo ${step} de ${TOTAL_STEPS}`}>
        <div key={step} className="vza-stack vza-swap">
          {step === 1 && (
            <>
              <TextField
                id="su-fullName"
                data-autofocus=""
                label="Nome completo"
                value={form.fullName}
                onChange={(e) => set("fullName", e.target.value)}
                onBlur={() => touch(["fullName"])}
                error={shown("fullName")}
                placeholder="Como está no documento"
                autoComplete="name"
                maxLength={120}
              />
              <TextField
                id="su-email"
                label="E-mail"
                type="email"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
                onBlur={() => touch(["email"])}
                error={shown("email")}
                hint={emailSuggestion ? (
                  <>Você quis dizer{" "}
                    <button type="button" onClick={() => set("email", emailSuggestion)} className={linkButtonClass}>{emailSuggestion}</button>?
                  </>
                ) : "É o seu login e é por ele que a senha se recupera."}
                placeholder="voce@empresa.com"
                autoComplete="email"
                inputMode="email"
                autoCapitalize="none"
                spellCheck={false}
              />
              <div className="vza-pair">
                <TextField
                  id="su-nickname"
                  label="Como quer ser chamado"
                  value={form.nickname}
                  onChange={(e) => set("nickname", e.target.value)}
                  onBlur={() => touch(["nickname"])}
                  error={shown("nickname")}
                  placeholder="Ex.: Mari"
                  autoComplete="nickname"
                  maxLength={30}
                />
                <TextField
                  id="su-phone"
                  label="WhatsApp"
                  value={form.phone}
                  onChange={(e) => set("phone", formatPhone(e.target.value))}
                  onBlur={() => touch(["phone"])}
                  error={shown("phone")}
                  placeholder="(11) 91234-5678"
                  autoComplete="tel-national"
                  inputMode="tel"
                />
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <ChoiceGroup
                id="su-accountType"
                name="accountType"
                legend="Tipo de conta"
                value={form.accountType}
                onChange={chooseAccountType}
                options={ACCOUNT_CHOICES}
                variant="segment"
              />
              {isCompany && (
                <TextField
                  id="su-companyName"
                  data-autofocus=""
                  label="Razão social"
                  value={form.companyName}
                  onChange={(e) => set("companyName", e.target.value)}
                  onBlur={() => touch(["companyName"])}
                  error={shown("companyName")}
                  placeholder="Nome da empresa no CNPJ"
                  autoComplete="organization"
                  maxLength={160}
                />
              )}
              <TextField
                id="su-document"
                data-autofocus={isCompany ? undefined : ""}
                label={isCompany ? "CNPJ" : "CPF"}
                value={form.document}
                onChange={(e) => set("document", formatDocument(e.target.value, form.accountType))}
                onBlur={() => touch(["document"])}
                error={shown("document")}
                placeholder={isCompany ? "00.000.000/0000-00" : "000.000.000-00"}
                inputMode="numeric"
                autoComplete="off"
                className="vza-mono"
              />
              <p className="vza-aside-note">
                <Shield aria-hidden="true" />
                <span>O documento fica criptografado, nunca aparece para os seus clientes e não pode ser alterado depois{isCompany ? ". O nome do passo anterior é o do responsável pela empresa." : "."}</span>
              </p>
            </>
          )}

          {step === 3 && (
            <>
              <ChoiceGroup
                id="su-segment"
                name="segment"
                legend="O que você vende"
                value={form.segment}
                onChange={(v) => { set("segment", v); touch(["segment"]); }}
                options={SEGMENT_OPTIONS}
                error={shown("segment")}
              />
              <ChoiceGroup
                id="su-monthlyRevenue"
                name="monthlyRevenue"
                legend="Faturamento por mês, estimado"
                value={form.monthlyRevenue}
                onChange={(v) => { set("monthlyRevenue", v); touch(["monthlyRevenue"]); }}
                options={REVENUE_OPTIONS}
                error={shown("monthlyRevenue")}
              />
              <ChoiceGroup
                id="su-referralSource"
                name="referralSource"
                legend="Onde conheceu a VetzPay"
                value={form.referralSource}
                onChange={(v) => { set("referralSource", v); touch(["referralSource"]); }}
                options={REFERRAL_OPTIONS}
                columns={3}
                error={shown("referralSource")}
              />
            </>
          )}

          {last && (
            <>
              <div>
                <PasswordField
                  id="su-password"
                  data-autofocus=""
                  label="Senha"
                  value={form.password}
                  onChange={(e) => set("password", e.target.value)}
                  onBlur={() => touch(["password"])}
                  error={shown("password")}
                  placeholder="Crie uma senha forte"
                  autoComplete="new-password"
                  maxLength={PASSWORD_MAX}
                  visible={showPassword}
                  onToggleVisible={() => setShowPassword((v) => !v)}
                />
                <PasswordHelp password={form.password} />
              </div>
              <PasswordField
                id="su-confirmPassword"
                label="Confirmar senha"
                value={form.confirmPassword}
                onChange={(e) => set("confirmPassword", e.target.value)}
                onBlur={() => touch(["confirmPassword"])}
                error={shown("confirmPassword")}
                placeholder="Digite a senha de novo"
                autoComplete="new-password"
                maxLength={PASSWORD_MAX}
                visible={showPassword}
                onToggleVisible={() => setShowPassword((v) => !v)}
              />

              {/* Conferência: cada grupo com o que foi preenchido e um "Editar" que volta à etapa e retorna aqui. */}
              <div className="vza-review">
                <p className="vza-review-title">Confira antes de criar</p>
                {summarySections(form).map((section) => (
                  <section key={section.title} aria-labelledby={`su-review-${section.step}`} className="vza-review-block">
                    <div className="vza-review-head">
                      <h2 id={`su-review-${section.step}`}>{section.title}</h2>
                      <button
                        type="button"
                        onClick={() => { setReturnToReview(true); setStep(section.step); }}
                        disabled={working}
                        aria-label={`Editar ${section.title.toLowerCase()}`}
                        className="vza-link"
                      >
                        Editar
                      </button>
                    </div>
                    <dl>
                      {section.rows.map((row) => (
                        <div key={row.label}>
                          <dt>{row.label}</dt>
                          <dd>{row.value || "—"}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                ))}
              </div>

              {/* No computador o "depois" fica no painel ao lado. */}
              <div className="lg:hidden">
                <p className="vza-review-title">Depois de criar a conta</p>
                <ol className="vza-seq vza-seq-sm">
                  {AFTER_SIGNUP.map((item, i) => (
                    <li key={item.title}><span aria-hidden="true">{i + 1}</span><p><strong>{item.title}</strong> {item.text}</p></li>
                  ))}
                </ol>
              </div>

              <div>
                <label className="vza-check">
                  <input
                    id="su-acceptTerms"
                    type="checkbox"
                    checked={form.acceptTerms}
                    onChange={(e) => { set("acceptTerms", e.target.checked); touch(["acceptTerms"]); }}
                    aria-invalid={shown("acceptTerms") ? true : undefined}
                    aria-describedby={shown("acceptTerms") ? "su-acceptTerms-error" : undefined}
                  />
                  <span>
                    Li e concordo com os{" "}
                    <a href="/termos-de-uso" target="_blank" rel="noopener noreferrer" className={linkButtonClass}>Termos de Uso</a>{" "}
                    e com a{" "}
                    <a href="/politica-de-privacidade" target="_blank" rel="noopener noreferrer" className={linkButtonClass}>Política de Privacidade</a>.
                  </span>
                </label>
                {shown("acceptTerms") && (
                  <p id="su-acceptTerms-error" role="alert" className="vza-error">{shown("acceptTerms")}</p>
                )}
              </div>
            </>
          )}

          {failure && (
            <div ref={failureRef}>
              <FormNotice
                tone="error"
                actions={failure.kind === "rejected" ? (
                  <>
                    <button type="button" onClick={() => onLogin(normalizeEmail(form.email))} className={linkButtonClass}>Entrar na conta</button>
                    <button type="button" onClick={() => onRecover(normalizeEmail(form.email))} className={linkButtonClass}>Recuperar senha</button>
                  </>
                ) : undefined}
              >
                {failure.message}
              </FormNotice>
            </div>
          )}

          <div className="vza-actions">
            {step > 1 && (
              <button type="button" disabled={working} onClick={() => { setReturnToReview(false); setStep(step - 1); }} className={secondaryButtonClass} aria-label="Voltar">
                <ArrowLeft aria-hidden="true" /><span className="vza-hide-xs">Voltar</span>
              </button>
            )}
            <button type="submit" disabled={working} className={`${primaryButtonClass} vza-grow`}>
              {phase === "creating" ? <><Spinner />Criando conta…</>
                : phase === "signing-in" ? <><Spinner />Entrando…</>
                : !last && returnToReview ? "Voltar à revisão"
                : !last ? <>Continuar <ArrowRight aria-hidden="true" /></>
                : "Criar conta"}
            </button>
          </div>
        </div>
      </form>

      <p className="vza-alt">
        Já tem conta?{" "}
        <button type="button" onClick={() => onLogin()} disabled={working} className={linkButtonClass}>Entrar</button>
      </p>
    </div>
  );
}
