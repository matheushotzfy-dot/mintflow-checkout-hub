import { useEffect, type CSSProperties, type ReactNode } from "react";
import { Lock } from "lucide-react";
import "../checkout.css";
import { formatClock } from "../useOfferTimer";
import { themeVars } from "../theme";
import type { CheckoutThemeMode } from "../types";

/** O app trava o scroll do documento; o checkout libera enquanto está na tela. */
function useCheckoutScroll() {
  useEffect(() => {
    document.documentElement.classList.add("ck-scroll");
    return () => document.documentElement.classList.remove("ck-scroll");
  }, []);
}

export function CheckoutShell({ mode, buttonColor, children }: { mode: CheckoutThemeMode; buttonColor?: string | null; children: ReactNode }) {
  useCheckoutScroll();
  const style: CSSProperties = themeVars(mode, buttonColor);
  return (
    <div className="ck" data-ck-theme={mode} style={style}>
      {children}
    </div>
  );
}

export function TimerBar({ secondsLeft, expired }: { secondsLeft: number; expired: boolean }) {
  return (
    <div className="ck-timer">
      <div className="ck-timer-in">
        <span id="ck-timer-label">{expired ? "O tempo da oferta acabou" : "Finalize a compra em"}</span>
        {!expired && <span className="ck-timer-clock ck-num" role="timer" aria-labelledby="ck-timer-label">{formatClock(secondsLeft)}</span>}
      </div>
    </div>
  );
}

export function Banner({ desktop, mobile }: { desktop: string | null; mobile: string | null }) {
  const wide = desktop || mobile;
  const narrow = mobile || desktop;
  if (!wide || !narrow) return null;
  return (
    <picture className="ck-banner">
      <source media="(min-width: 768px)" srcSet={wide} />
      <img src={narrow} alt="" />
    </picture>
  );
}

/** Marca pequena da VetzPay (o mesmo "V" da logo, desenhado na cor do texto, para combinar com qualquer tema). */
function SealMark() {
  return (
    <svg width="14" height="14" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect width="64" height="64" rx="17" fill="currentColor" opacity="0.14" />
      <g transform="translate(-1.5 1.5)" stroke="currentColor" strokeWidth="8.5" strokeLinecap="round">
        <path d="M16.5 17.5 L30.5 46" />
        <path d="M30.5 46 L41.5 24.5" />
      </g>
      <rect x="44" y="11" width="9" height="9" rx="1.5" transform="rotate(45 48.5 15.5)" fill="currentColor" />
    </svg>
  );
}

/** Rodapé de toda tela do checkout: o selo e os links legais. */
export function CheckoutFoot({ label = "Checkout VetzPay" }: { label?: string }) {
  return (
    <footer className="ck-foot">
      <span className="ck-seal"><SealMark />{label}</span>
      <span className="ck-foot-links">
        <a href="/termos-de-uso" target="_blank" rel="noopener noreferrer">Termos</a>
        <a href="/politica-de-privacidade" target="_blank" rel="noopener noreferrer">Privacidade</a>
      </span>
    </footer>
  );
}

/** Linha de cima: de quem é a cobrança e o aviso de conexão segura. */
export function MerchantRow({ name }: { name: string | null }) {
  const initial = (name ?? "").trim().charAt(0).toUpperCase();
  return (
    <div className="ck-merchant">
      <span className="ck-merchant-mark" aria-hidden="true">{initial || <Lock size={12} />}</span>
      <span className="ck-merchant-name">{name ? `Vendido por ${name}` : "Pagamento"}</span>
      <span className="ck-merchant-safe"><Lock size={12} aria-hidden="true" />Conexão segura</span>
    </div>
  );
}
