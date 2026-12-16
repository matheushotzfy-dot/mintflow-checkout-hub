import { forwardRef, useId, type ReactNode } from "react";
import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { FieldHint } from "@/components/seller-ui/form";

/** Etiqueta pequena (tipo de conta, apelido…). */
export function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("vzm-tag", className)}>{children}</span>;
}

/** Célula de dado (rótulo, valor e apoio) para as faixas de fatos. */
export function Fact({ label, children, sub, className }: { label: string; children: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <div className={cn("vzm-fact", className)}>
      <dt>{label}</dt>
      <dd>{children}</dd>
      {sub && <p>{sub}</p>}
    </div>
  );
}

/**
 * Um bloco de configuração de Minha conta: à esquerda o nome e a explicação, à direita o conteúdo.
 * Os blocos ficam um embaixo do outro, separados por um fio (sem caixa dentro de caixa).
 */
export const Block = forwardRef<HTMLElement, { id: string; title: string; subtitle?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string; label?: string }>(
  function Block({ id, title, subtitle, aside, children, className, label }, ref) {
    return (
      <section ref={ref} className={cn("vzm-block", className)} aria-labelledby={id}>
        <header className="vzm-block-head">
          {label && <p className="vzm-eyebrow">{label}</p>}
          <h2 id={id} className="vzm-block-title">{title}</h2>
          {subtitle && <p className="vzm-block-sub">{subtitle}</p>}
          {aside && <div className="vzm-block-aside">{aside}</div>}
        </header>
        <div className="vzm-block-body">{children}</div>
      </section>
    );
  },
);

/** Aviso de erro de envio dentro de um bloco. */
export function ErrorLine({ children }: { children: ReactNode }) {
  return <p role="alert" className="vzm-error">{children}</p>;
}

/** Campo de texto com rótulo, apoio e erro ligados por id (leitor de tela lê o erro junto do campo). */
export function Field({ id: given, label, hint, error, locked, optional, children }: {
  id?: string; label: string; hint?: ReactNode; error?: string; locked?: boolean; optional?: boolean;
  children: (p: { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined }) => ReactNode;
}) {
  const auto = useId();
  const id = given ?? auto;
  const note = error || hint ? `${id}-note` : undefined;
  return (
    <div className="min-w-0">
      <div className="vzm-label">
        <label htmlFor={id}>{label}</label>
        {optional && <span>opcional</span>}
        {locked && <Lock className="h-3 w-3 text-muted-foreground" aria-label="Campo travado" />}
      </div>
      {children({ id, "aria-invalid": !!error, "aria-describedby": note })}
      {(error || hint) && (
        <FieldHint className={cn(error && "font-medium text-destructive")}>
          <span id={note} role={error ? "alert" : undefined}>{error || hint}</span>
        </FieldHint>
      )}
    </div>
  );
}

/** Campo travado: mostra o valor com um cadeado, sem parecer um campo quebrado. */
export function LockedInput({ id, value, ...aria }: { id: string; value: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) {
  return (
    <div className="relative">
      <input id={id} readOnly value={value} className="vp-field vzm-locked" {...aria} />
      <Lock className="pointer-events-none absolute right-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
    </div>
  );
}

