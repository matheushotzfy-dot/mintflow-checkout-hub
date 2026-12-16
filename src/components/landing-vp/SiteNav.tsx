import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { VetzPayLogo } from "@/components/VetzPayLogo";
import { NAV_LINKS } from "./landingData";

export interface SiteNavProps { onLogin: () => void; onSignup: () => void }

const SECTION_IDS = NAV_LINKS.map((l) => l.href.slice(1));

/** Seção que está no meio da tela, para marcar o item do menu com `aria-current`. */
function useActiveSection(): string | null {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    const visible = new Set<string>();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? visible.add(e.target.id) : visible.delete(e.target.id)));
      setActive([...SECTION_IDS].reverse().find((id) => visible.has(id)) ?? null);
    }, { rootMargin: "-45% 0px -50% 0px" });
    SECTION_IDS.forEach((id) => { const el = document.getElementById(id); if (el) observer.observe(el); });
    return () => observer.disconnect();
  }, []);
  return active;
}

export function Wordmark() {
  return (
    <span className="vzl-brand">
      <VetzPayLogo size={26} />
      <span className="vzl-wordmark">vetz<b>pay</b></span>
    </span>
  );
}

export function SiteNav({ onLogin, onSignup }: SiteNavProps) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const active = useActiveSection();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Menu do celular: trava a rolagem, fecha com Esc (o foco volta ao botão) e ao passar para a largura do computador.
  useEffect(() => {
    if (!open) return undefined;
    const root = document.documentElement;
    root.classList.add("vzl-menu-open");
    menuRef.current?.querySelector<HTMLElement>("a, button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    const wide = window.matchMedia?.("(min-width: 1024px)");
    const onWide = () => { if (wide?.matches) setOpen(false); };
    window.addEventListener("keydown", onKey);
    wide?.addEventListener?.("change", onWide);
    return () => {
      root.classList.remove("vzl-menu-open");
      window.removeEventListener("keydown", onKey);
      wide?.removeEventListener?.("change", onWide);
    };
  }, [open]);

  return (
    <header className="vzl-nav" data-scrolled={scrolled || open ? "" : undefined}>
      <a href="#conteudo" className="vzl-skip">Pular para o conteúdo</a>
      <div className="vzl-wrap vzl-nav-row">
        <a href="#topo" className="vzl-nav-home" aria-label="VetzPay, início"><Wordmark /></a>
        <nav className="vzl-nav-links" aria-label="Seções da página">
          {NAV_LINKS.map((l) => (
            <a key={l.href} href={l.href} aria-current={active === l.href.slice(1) ? "location" : undefined}>{l.label}</a>
          ))}
          <Link to="/documentacao">Documentação</Link>
        </nav>
        <div className="vzl-nav-end">
          <button type="button" onClick={onLogin} className="vzl-btn vzl-btn-text vzl-hide-sm">Entrar</button>
          <button type="button" onClick={onSignup} className="vzl-btn vzl-btn-sm">Abrir conta</button>
          <button
            ref={toggleRef}
            type="button"
            className="vzl-menu-btn"
            aria-label={open ? "Fechar menu" : "Abrir menu"}
            aria-expanded={open}
            aria-controls="vzl-menu"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-[18px] w-[18px]" /> : <Menu className="h-[18px] w-[18px]" />}
          </button>
        </div>
      </div>
      {open && (
        <>
          <div className="vzl-menu-scrim" onClick={() => setOpen(false)} />
          <div id="vzl-menu" ref={menuRef} className="vzl-menu">
            <nav className="vzl-wrap" aria-label="Seções da página">
              {NAV_LINKS.map((l) => (
                <a key={l.href} href={l.href} onClick={() => setOpen(false)} aria-current={active === l.href.slice(1) ? "location" : undefined}>
                  {l.label}
                </a>
              ))}
              <Link to="/documentacao" onClick={() => setOpen(false)}>Documentação</Link>
              <Link to="/status" onClick={() => setOpen(false)}>Status</Link>
              <div className="vzl-menu-actions">
                <button type="button" onClick={() => { setOpen(false); onSignup(); }} className="vzl-btn">Abrir conta</button>
                <button type="button" onClick={() => { setOpen(false); onLogin(); }} className="vzl-btn vzl-btn-ghost">Entrar</button>
              </div>
            </nav>
          </div>
        </>
      )}
    </header>
  );
}
