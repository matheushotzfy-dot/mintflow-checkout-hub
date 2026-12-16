import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import "@/styles/vz-shell.css";

/** Título de uma etapa do editor (produto, checkout, curso). */
export function StudioHeading({ title, subtitle, aside }: { title: ReactNode; subtitle?: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="vzs-title">{title}</h2>
        {subtitle && <p className="vzs-sub-text mt-1.5 max-w-[60ch]">{subtitle}</p>}
      </div>
      {aside}
    </div>
  );
}

/** Painel de conteúdo do editor. */
export function StudioPanel({ title, subtitle, aside, children, className }: { title?: ReactNode; subtitle?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("vp-sheet p-5 sm:p-6", className)}>
      {(title || aside) && (
        <div className="mb-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-[13.5px] leading-snug text-muted-foreground">{subtitle}</p>}
          </div>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

/** Opção de escolha única em cartão (tipo de entrega, tipo de upsell…). Use dentro de role="radiogroup". */
export function OptionCard({ selected, onClick, icon, title, description, badge, disabled, tone = "primary" }: {
  selected: boolean; onClick: () => void; icon?: ReactNode; title: string; description?: string; badge?: string; disabled?: boolean; tone?: "primary" | "info";
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-disabled={disabled || undefined}
      disabled={disabled}
      onClick={onClick}
      className="vzs-option group relative"
    >
      {icon && (
        <span className="vzs-glyph" data-size="sm" data-tone={selected ? (tone === "info" ? "info" : "primary") : undefined}>{icon}</span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="text-[14px] font-medium leading-tight text-foreground">{title}</span>
          {badge && <span className="vzs-soon">{badge}</span>}
        </span>
        {description && <span className="mt-1 block text-[13px] leading-snug text-muted-foreground">{description}</span>}
      </span>
      {selected && <span aria-hidden className="grid h-5 w-5 shrink-0 place-items-center rounded-[6px] bg-primary text-primary-foreground"><Check className="h-3 w-3" strokeWidth={3} /></span>}
    </button>
  );
}

const NOTICE_TONE = { info: "info", warn: "warn", ok: "ok" } as const;
const NOTICE_ICON = { info: "info", warn: "warning", ok: "primary" } as const;

/** Aviso em linha: explica um limite ou o que acontece, sem bloquear. */
export function Notice({ icon, title, children, tone = "info", className }: { icon?: ReactNode; title?: string; children: ReactNode; tone?: keyof typeof NOTICE_TONE; className?: string }) {
  return (
    <div data-tone={NOTICE_TONE[tone]} className={cn("vzs-note", className)}>
      {icon && <span className="vzs-glyph" data-size="sm" data-tone={NOTICE_ICON[tone]}>{icon}</span>}
      <div className="min-w-0 text-[13.5px] leading-relaxed text-muted-foreground">
        {title && <p className="text-[14px] font-semibold leading-tight text-foreground">{title}</p>}
        <div className={title ? "mt-1" : undefined}>{children}</div>
      </div>
    </div>
  );
}

/** Estado vazio dentro de uma etapa (precisa salvar antes, nada cadastrado…). */
export function StepEmpty({ icon, title, children, action }: { icon: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="vp-sheet grid place-items-center px-6 py-14 text-center">
      <span className="vzs-glyph">{icon}</span>
      <p className="mt-4 text-[15px] font-semibold tracking-[-0.01em] text-foreground">{title}</p>
      {children && <p className="mt-1 max-w-[380px] text-[13.5px] leading-relaxed text-muted-foreground">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
