/**
 * CookieConsent — LGPD (Lei nº 13.709/2018) + Marco Civil da Internet compliant
 *
 * Requisitos legais aplicados:
 * - Consentimento livre, informado, específico e granular (LGPD art. 5º, XII e art. 8º)
 * - Opção de recusar tão fácil quanto aceitar (ANPD Guia de Cookies, 2023)
 * - Categorias granulares (necessários, analíticos, marketing)
 * - Cookies não-essenciais bloqueados até consentimento explícito
 * - Registro do consentimento com timestamp (LGPD art. 8º §6º — comprovação)
 * - Link para Política de Privacidade
 * - Possibilidade de revogar/reconfigurar a qualquer momento
 */
import { useEffect, useRef, useState } from "react";
import { Shield, BarChart3, Target, X, Check } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import "@/styles/vz-landing.css";

const STORAGE_KEY = "vetzpay-cookie-consent-v1";

export type CookiePreferences = {
  necessary: true; // sempre true (base legal: legítimo interesse / execução de contrato)
  analytics: boolean;
  marketing: boolean;
  timestamp: string;
  version: 1;
};

function loadConsent(): CookiePreferences | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CookiePreferences;
    if (parsed?.version !== 1) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveConsent(prefs: Omit<CookiePreferences, "timestamp" | "version" | "necessary">) {
  const value: CookiePreferences = {
    necessary: true,
    analytics: prefs.analytics,
    marketing: prefs.marketing,
    timestamp: new Date().toISOString(),
    version: 1,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  window.dispatchEvent(new CustomEvent("vetzpay:cookie-consent", { detail: value }));
}

export function openCookieSettings() {
  window.dispatchEvent(new Event("vetzpay:open-cookie-settings"));
}

type Category = { key: "necessary" | "analytics" | "marketing"; icon: typeof Shield; title: string; desc: string; locked?: boolean };

const CATEGORIES: Category[] = [
  {
    key: "necessary",
    icon: Shield,
    title: "Estritamente necessários",
    desc: "Essenciais para autenticação, segurança e funcionamento da plataforma. Não podem ser desativados.",
    locked: true,
  },
  {
    key: "analytics",
    icon: BarChart3,
    title: "Análise e desempenho",
    desc: "Ajudam a entender como você usa a plataforma para melhorarmos a experiência (métricas agregadas e anônimas).",
  },
  {
    key: "marketing",
    icon: Target,
    title: "Marketing e personalização",
    desc: "Usados para exibir conteúdo relevante, medir campanhas e evitar publicidade repetitiva.",
  },
];

export function CookieConsent() {
  const [visible, setVisible] = useState(false);
  const [managing, setManaging] = useState(false);
  const [prefs, setPrefs] = useState({ analytics: false, marketing: false });
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const existing = loadConsent();
    if (!existing) {
      // Delay a beat so the page can paint first (não bloqueia LCP)
      const t = window.setTimeout(() => setVisible(true), 600);
      return () => window.clearTimeout(t);
    } else {
      setPrefs({ analytics: existing.analytics, marketing: existing.marketing });
    }
  }, []);

  useEffect(() => {
    const handler = () => {
      const existing = loadConsent();
      if (existing) setPrefs({ analytics: existing.analytics, marketing: existing.marketing });
      setManaging(true);
      setVisible(true);
    };
    window.addEventListener("vetzpay:open-cookie-settings", handler);
    return () => window.removeEventListener("vetzpay:open-cookie-settings", handler);
  }, []);

  // Ao abrir as preferências o foco vai para o painel; Esc volta para o aviso compacto.
  useEffect(() => {
    if (!visible || !managing) return undefined;
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setManaging(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, managing]);

  const acceptAll = () => {
    saveConsent({ analytics: true, marketing: true });
    setVisible(false);
    setManaging(false);
  };

  const rejectAll = () => {
    saveConsent({ analytics: false, marketing: false });
    setVisible(false);
    setManaging(false);
  };

  const savePartial = () => {
    saveConsent(prefs);
    setVisible(false);
    setManaging(false);
  };

  if (!visible) return null;

  return (
    <div className="vzl-ck">
      {managing && <div className="vzl-ck-scrim" onClick={() => setManaging(false)} />}
      <div className={cn("vzl-ck-dock", managing && "vzl-ck-dock-wide")}>
        <div
          ref={panelRef}
          role={managing ? "dialog" : "region"}
          aria-modal={managing ? true : undefined}
          aria-labelledby="cookie-consent-title"
          tabIndex={-1}
          className="vzl-ck-panel animate-in fade-in-0 slide-in-from-bottom-2 duration-200 motion-reduce:animate-none"
        >
          {!managing ? (
            <div className="vzl-ck-bar">
              <div className="vzl-ck-text">
                <p id="cookie-consent-title" className="vzl-ck-title">Sua privacidade importa</p>
                <p className="vzl-ck-desc">
                  Usamos cookies para operar a plataforma com segurança, medir desempenho e melhorar sua experiência, conforme a{" "}
                  <Link to="/politica-de-privacidade" className="vzl-ck-link">Política de Privacidade</Link>
                  {" "}e a LGPD (Lei nº 13.709/2018). Você pode aceitar, recusar ou personalizar.
                </p>
              </div>
              <div className="vzl-ck-actions">
                <button type="button" onClick={() => setManaging(true)} className="vzl-btn vzl-btn-sm vzl-btn-text">Gerenciar</button>
                <button type="button" onClick={rejectAll} className="vzl-btn vzl-btn-sm vzl-btn-ghost">Recusar todos</button>
                <button type="button" onClick={acceptAll} className="vzl-btn vzl-btn-sm">Aceitar todos</button>
              </div>
            </div>
          ) : (
            <div className="vzl-ck-manage">
              <div className="vzl-ck-head">
                <div>
                  <p id="cookie-consent-title" className="vzl-ck-title vzl-ck-title-lg">Preferências de cookies</p>
                  <p className="vzl-ck-desc">
                    Escolha por categoria. Seu consentimento é registrado com data e hora, como pede o art. 8º da LGPD.
                  </p>
                </div>
                <button type="button" onClick={() => setManaging(false)} className="vzl-ck-close" aria-label="Fechar">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <ul className="vzl-ck-list">
                {CATEGORIES.map((cat) => {
                  const active = cat.locked ? true : prefs[cat.key as "analytics" | "marketing"];
                  const Icon = cat.icon;
                  return (
                    <li key={cat.key}>
                      <Icon className="vzl-ck-icon h-4 w-4" aria-hidden="true" />
                      <div className="vzl-ck-text">
                        <p className="vzl-ck-cat">
                          {cat.title}
                          {cat.locked && <span className="vzl-ck-always">Sempre ativo</span>}
                        </p>
                        <p className="vzl-ck-desc">{cat.desc}</p>
                      </div>
                      <button
                        type="button"
                        disabled={cat.locked}
                        onClick={() => setPrefs((p) => ({ ...p, [cat.key]: !p[cat.key as "analytics" | "marketing"] }))}
                        aria-pressed={active}
                        aria-label={`${cat.title}: ${active ? "ativado" : "desativado"}`}
                        className="vzl-ck-switch rounded-full"
                        data-on={active ? "" : undefined}
                      >
                        <span />
                      </button>
                    </li>
                  );
                })}
              </ul>

              <div className="vzl-ck-foot">
                <p className="vzl-ck-desc">Você pode mudar a escolha a qualquer momento pelo rodapé do site.</p>
                <div className="vzl-ck-actions">
                  <button type="button" onClick={rejectAll} className="vzl-btn vzl-btn-sm vzl-btn-ghost">Recusar todos</button>
                  <button type="button" onClick={savePartial} className="vzl-btn vzl-btn-sm">
                    <Check className="h-4 w-4" aria-hidden="true" />
                    Salvar preferências
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default CookieConsent;
