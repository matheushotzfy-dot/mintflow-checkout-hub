import type { ReactNode } from "react";
import { CoinPagLogo } from "@/components/CoinPagLogo";
import "@/styles/vz-shell.css";

/** Estado vazio: aponta o próximo passo, nunca só avisa que não há nada. */
export function EmptyPanel({ icon, title, text, action }: { icon?: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="grid place-items-center px-6 py-14 text-center">
      <span className="vzs-glyph">{icon ?? <CoinPagLogo size={22} plate={false} />}</span>
      <p className="mt-4 text-[15px] font-semibold tracking-[-0.01em] text-foreground">{title}</p>
      <p className="mt-1 max-w-[380px] text-[13.5px] leading-relaxed text-muted-foreground">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
