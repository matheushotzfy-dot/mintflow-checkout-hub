import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * CoinPag logomark: tile violeta com um "C" de moeda e um losango ciano (Pix) entrando na abertura. SVG inline, cores pelos tokens, nítido em qualquer tamanho.
 */
export interface CoinPagLogoProps {
  className?: string;
  size?: number;
  withWordmark?: boolean;
  /** Mantido por compatibilidade; a marca é estática. */
  animated?: boolean;
  /** Desenha o tile atrás da marca. Padrão: true. */
  plate?: boolean;
}

export function CoinPagLogo({ className, size = 32, withWordmark = false, plate = true }: CoinPagLogoProps) {
  const uid = useId().replace(/:/g, "");
  const gid = `vz-tile-${uid}`;
  const ink = plate ? "#FFFFFF" : "hsl(var(--primary))";
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" role="img" aria-label="CoinPag" className="shrink-0">
        {plate && (
          <>
            <defs>
              <linearGradient id={gid} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#9B82FF" />
                <stop offset="0.55" stopColor="#6E4BFF" />
                <stop offset="1" stopColor="#4B27E0" />
              </linearGradient>
            </defs>
            <rect width="64" height="64" rx="17" fill={`url(#${gid})`} />
            <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="16.25" stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="1.5" />
          </>
        )}
        {/* "C" de moeda com o losango do Pix entrando na abertura. */}
        <path d="M39.28 41.70 A14.5 14.5 0 1 1 39.28 22.30" stroke={ink} strokeWidth="8.5" strokeLinecap="round" />
        <rect x="40" y="27" width="10" height="10" rx="2" transform="rotate(45 45 32)" fill="#38E1FF" />
      </svg>
      {withWordmark && (
        <span className="font-display font-semibold tracking-[-0.04em] text-[1.15em] leading-none text-foreground">
          coin<span className="text-primary">pag</span>
        </span>
      )}
    </span>
  );
}

export const VenxpayLogo = CoinPagLogo;
export default CoinPagLogo;
