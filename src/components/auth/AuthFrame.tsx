/**
 * Moldura de coluna única das outras entradas (aluno, admin, equipe) e das telas de passagem
 * (retorno do e-mail, entrar como seller). Mesmo desenho do `/auth`: marca no topo, coluna de 400px, rodapé fino.
 * Estilo em `src/styles/vz-auth.css` (prefixo `vza-`).
 */
import type { ReactNode } from "react";
import { CoinPagLogo } from "@/components/CoinPagLogo";
import "@/styles/vz-auth.css";

interface AuthFrameProps {
  /** Etiqueta ao lado da marca (ex.: "admin", "equipe", "área de membros"). */
  tag?: string;
  /** Algo à direita do topo (ex.: botão de tema). */
  right?: ReactNode;
  /** Link da marca. Sem link, a marca é só imagem. */
  homeHref?: string;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function AuthFrame({ tag, right, homeHref, footer, children, className }: AuthFrameProps) {
  const brand = <CoinPagLogo size={26} withWordmark />;
  return (
    <div className={className ? `vza vza-solo ${className}` : "vza vza-solo"}>
      <header className="vza-top">
        <span className="vza-brand-row">
          {homeHref ? <a href={homeHref} className="vza-brand" aria-label="CoinPag, página inicial">{brand}</a> : <span className="vza-brand">{brand}</span>}
          {tag && <span className="vza-tag">{tag}</span>}
        </span>
        {right}
      </header>
      <main className="vza-stage">
        <div className="vza-col">{children}</div>
      </main>
      {footer && <footer className="vza-foot">{footer}</footer>}
    </div>
  );
}

export default AuthFrame;
