import type { ReactNode } from "react";
import "@/styles/vz-shell.css";

export interface PageHeadProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Botões à direita (no celular descem para baixo do título). */
  actions?: ReactNode;
}

/** Cabeçalho padrão das telas do seller: título de 26px, apoio curto e as ações alinhadas à base. */
export function PageHead({ title, subtitle, actions }: PageHeadProps) {
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-8">
      <div className="min-w-0">
        <h1 className="vzs-title">{title}</h1>
        {subtitle && <p className="vzs-sub-text mt-1.5 max-w-[68ch]">{subtitle}</p>}
      </div>
      {actions && <div className="vp-head-actions flex flex-wrap items-center gap-2 md:shrink-0 md:justify-end">{actions}</div>}
    </header>
  );
}
