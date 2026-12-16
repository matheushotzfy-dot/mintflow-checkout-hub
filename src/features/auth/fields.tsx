/**
 * Peças de formulário do login, do cadastro e da recuperação (visual em `src/styles/vz-auth.css`, prefixo `vza-`).
 * Erro de campo sempre aparece embaixo do campo (`role="alert"`), ligado por `aria-describedby`,
 * e a cor de erro vem de `aria-invalid`: nada depende só de cor.
 * Os campos são `<input>` puros com classe própria: as regras globais antigas de `input` (raio 8px, borda e fundo
 * com !important) perdem para os seletores do `vz-auth.css`.
 */
import { forwardRef, useEffect, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { AlertTriangle, Check, CheckCircle2, Eye, EyeOff, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { passwordRules, passwordStrength, secondsLeft } from "./authModel";

export const primaryButtonClass = "vza-btn vza-btn-primary";
export const secondaryButtonClass = "vza-btn vza-btn-quiet";
export const linkButtonClass = "vza-link";

export function describedBy(id: string, error?: string, hint?: ReactNode): string | undefined {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}

/* ───────────────────────── cabeçalho e avisos ───────────────────────── */

export function AuthHeading({ title, sub }: { title: string; sub: ReactNode }) {
  return (
    <div className="vza-heading">
      <h1 data-auth-heading tabIndex={-1} className="vza-title">{title}</h1>
      <p className="vza-sub">{sub}</p>
    </div>
  );
}

export type NoticeTone = "error" | "info" | "success";

export function FormNotice({ tone, children, actions, className }: { tone: NoticeTone; children: ReactNode; actions?: ReactNode; className?: string }) {
  const Icon = tone === "error" ? AlertTriangle : tone === "success" ? CheckCircle2 : Info;
  return (
    <div role={tone === "error" ? "alert" : "status"} data-tone={tone} className={cn("vza-notice", className)}>
      <Icon className="vza-notice-icon" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p>{children}</p>
        {actions && <div className="vza-notice-actions">{actions}</div>}
      </div>
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("vza-spinner", className)} />;
}

/* ───────────────────────── campos ───────────────────────── */

interface ShellProps { id: string; label: ReactNode; error?: string; hint?: ReactNode; children: ReactNode; className?: string; aside?: ReactNode }

export function FieldShell({ id, label, error, hint, children, className, aside }: ShellProps) {
  return (
    <div className={cn("vza-field", className)}>
      <div className="vza-label-row">
        <label htmlFor={id} className="vza-label">{label}</label>
        {aside}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="vza-error">
          <AlertTriangle aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <div id={`${id}-hint`} className="vza-hint">{hint}</div>
      ) : null}
    </div>
  );
}

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  id: string;
  label: ReactNode;
  error?: string;
  hint?: ReactNode;
  trailing?: ReactNode;
  wrapperClassName?: string;
  /** Algo à direita do rótulo (ex.: "Esqueceu a senha?"). */
  labelAside?: ReactNode;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { id, label, error, hint, trailing, wrapperClassName, className, labelAside, ...input },
  ref,
) {
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} className={wrapperClassName} aside={labelAside}>
      <div className="vza-control">
        <input
          ref={ref}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          className={cn("vza-input", trailing ? "vza-input-trail" : undefined, className)}
          {...input}
        />
        {trailing && <span className="vza-trailing">{trailing}</span>}
      </div>
    </FieldShell>
  );
});

interface PasswordFieldProps extends Omit<TextFieldProps, "type" | "trailing"> {
  visible: boolean;
  onToggleVisible: () => void;
}

export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(function PasswordField(
  { visible, onToggleVisible, ...props },
  ref,
) {
  return (
    <TextField
      ref={ref}
      {...props}
      type={visible ? "text" : "password"}
      trailing={
        <button
          type="button"
          onClick={onToggleVisible}
          aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
          aria-pressed={visible}
          className="vza-eye"
        >
          {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </button>
      }
    />
  );
});

/* ───────────────────────── escolhas (rádio nativo) ───────────────────────── */

export interface Choice { value: string; label: string; hint?: string; icon?: ReactNode }

interface ChoiceGroupProps {
  id: string;
  name: string;
  legend: string;
  value: string;
  onChange: (value: string) => void;
  options: ReadonlyArray<Choice>;
  /** `segment` é o seletor de duas opções lado a lado com uma frase; `chip` é só o texto em grade. */
  variant?: "segment" | "chip";
  /** Colunas dos chips a partir de 640 px (no celular são sempre 2). */
  columns?: 2 | 3;
  error?: string;
}

export function ChoiceGroup({ id, name, legend, value, onChange, options, variant = "chip", columns = 2, error }: ChoiceGroupProps) {
  return (
    <fieldset id={id} className="vza-fieldset" aria-describedby={error ? `${id}-error` : undefined} aria-invalid={error ? true : undefined}>
      <legend className="vza-label">{legend}</legend>
      <div className={variant === "segment" ? "vza-segment" : "vza-chips"} data-cols={columns}>
        {options.map((option) => {
          const checked = value === option.value;
          return (
            <label key={option.value} className="vza-choice" data-checked={checked ? "" : undefined}>
              <input type="radio" name={name} value={option.value} checked={checked} onChange={() => onChange(option.value)} className="sr-only" />
              {variant === "segment" ? (
                <span className="vza-seg-body">
                  <span className="vza-seg-top">
                    {option.icon && <span className="vza-seg-icon" aria-hidden="true">{option.icon}</span>}
                    <span className="vza-seg-label">{option.label}</span>
                    <span className="vza-radio" aria-hidden="true" />
                  </span>
                  {option.hint && <span className="vza-seg-hint">{option.hint}</span>}
                </span>
              ) : (
                <span className="vza-chip">
                  <span>{option.label}</span>
                  {checked && <Check aria-hidden="true" />}
                </span>
              )}
            </label>
          );
        })}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="vza-error">
          <AlertTriangle aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </fieldset>
  );
}

/* ───────────────────────── senha: força e regras ───────────────────────── */

export function PasswordHelp({ password }: { password: string }) {
  const strength = passwordStrength(password);
  return (
    <div className="vza-pw">
      {password && (
        <div className="vza-pw-meter" role="status" aria-live="polite" data-level={strength.level}>
          <span className="vza-pw-bars" aria-hidden="true"><i /><i /><i /></span>
          <span className="vza-pw-label">Senha {strength.label.toLowerCase()}</span>
        </div>
      )}
      <ul className="vza-pw-rules" aria-label="Regras da senha">
        {passwordRules(password).map((rule) => (
          <li key={rule.id} data-ok={password && rule.ok ? "" : undefined}>
            <Check aria-hidden="true" />
            {password && <span className="sr-only">{rule.ok ? "Cumprida: " : "Falta: "}</span>}
            {rule.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ───────────────────────── contagem regressiva ───────────────────────── */

/** Segundos que faltam para liberar um botão (reenvio de código, pausa depois de erros). */
export function useCountdown() {
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (until <= Date.now()) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= until) clearInterval(timer);
    }, 500);
    return () => clearInterval(timer);
  }, [until]);

  const start = (seconds: number) => {
    const current = Date.now();
    setNow(current);
    setUntil(current + seconds * 1000);
  };

  return { seconds: secondsLeft(until, now), start };
}
