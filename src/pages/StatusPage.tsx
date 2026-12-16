/**
 * Status dos serviços (`/status`). Mesma identidade escura da landing (`PublicShell`, CSS em `src/styles/vz-landing.css`).
 * Mede a partir do navegador de quem abre: servidor (`get_platform_pauses`, que também diz se a equipe pausou
 * pagamentos ou saques), login (`/auth/v1/health`) e se o checkout já tem adquirente. Regras em `features/status/statusModel.ts`.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Seo } from "@/components/Seo";
import { PublicShell } from "@/components/landing-vp/Footer";
import { parsePauses } from "@/hooks/usePlatformPauses";
import { defaultCheckoutProcessor } from "@/features/public-checkout/processor";
import { HEALTH_LABEL, buildRows, summarize, type Health, type Probe, type StatusInput } from "@/features/status/statusModel";
import "@/styles/vz-landing.css";

const REFRESH_MS = 60_000;
const TIMEOUT_MS = 10_000;

async function timed<T>(job: () => Promise<T>): Promise<{ value: T | null; ms: number; ok: boolean }> {
  const start = performance.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const value = await Promise.race([
      job(),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), TIMEOUT_MS); }),
    ]);
    return { value, ms: Math.round(performance.now() - start), ok: true };
  } catch {
    return { value: null, ms: Math.round(performance.now() - start), ok: false };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function checkAll(): Promise<StatusInput> {
  const [api, auth] = await Promise.all([
    timed(async () => {
      const { data, error } = await supabase.rpc("get_platform_pauses" as never);
      if (error) throw error;
      return parsePauses(data);
    }),
    timed(async () => {
      const url = import.meta.env.VITE_SUPABASE_URL;
      const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
      const res = await fetch(`${url}/auth/v1/health`, { headers: { apikey: key }, cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      return true;
    }),
  ]);
  const probe = (r: { ms: number; ok: boolean }): Probe => ({ ok: r.ok, ms: r.ms });
  return { api: probe(api), auth: probe(auth), pauses: api.value, paymentsLive: defaultCheckoutProcessor.available };
}

const EMPTY: StatusInput = { api: null, auth: null, pauses: null, paymentsLive: defaultCheckoutProcessor.available };

function Dot({ health }: { health: Health }) {
  return <span className="vzl-dot" data-health={health} aria-hidden="true" />;
}

export default function StatusPage() {
  const [input, setInput] = useState<StatusInput>(EMPTY);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    const next = await checkAll();
    setInput(next);
    setCheckedAt(new Date());
    setBusy(false);
    running.current = false;
  }, []);

  useEffect(() => {
    void run();
    // Só confere de novo com a aba visível; ao voltar para a aba, confere na hora.
    const tick = window.setInterval(() => { if (document.visibilityState === "visible") void run(); }, REFRESH_MS);
    const onVisible = () => { if (document.visibilityState === "visible") void run(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [run]);

  const rows = buildRows(input);
  const summary = summarize(rows);
  const time = checkedAt?.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "America/Sao_Paulo" });

  const tone = summary.tone === "ok" ? "ok" : summary.tone === "down" ? "down" : summary.tone === "warn" ? "paused" : "checking";

  return (
    <PublicShell>
      <Seo title="Status dos serviços — CoinPag" description="Veja agora se o painel, o login, os pagamentos e os saques da CoinPag estão funcionando." path="/status" />
      <div className="vzl-wrap vzl-narrow">
        <p className="vzl-label">Status</p>
        <h1 className="vzl-h2 vzl-page-title">Status dos serviços</h1>

        <section className="vzl-st-summary" data-tone={summary.tone} aria-live="polite">
          <Dot health={tone} />
          <div className="vzl-st-text">
            <p className="vzl-st-title">{summary.title}</p>
            <p className="vzl-st-time">
              {time ? `Conferido às ${time} (horário de Brasília), a partir do seu navegador.` : "Conferindo agora, a partir do seu navegador."}
            </p>
          </div>
          <button type="button" className="vzl-btn vzl-btn-sm vzl-btn-ghost" onClick={() => void run()} disabled={busy} aria-label="Conferir de novo">
            <RefreshCw className={busy ? "h-4 w-4 animate-spin motion-reduce:animate-none" : "h-4 w-4"} aria-hidden="true" />
            <span className="vzl-hide-sm">{busy ? "Conferindo…" : "Conferir de novo"}</span>
          </button>
        </section>

        <ul className="vzl-st-list" aria-label="Serviços">
          {rows.map((r) => (
            <li key={r.id}>
              <Dot health={r.health} />
              <div className="vzl-st-text">
                <p className="vzl-st-name">{r.name}</p>
                <p className="vzl-st-detail">{r.detail}</p>
              </div>
              <div className="vzl-st-side">
                <p className="vzl-st-label" data-health={r.health}>{HEALTH_LABEL[r.health]}</p>
                {r.ms !== undefined && <p className="vzl-st-ms">{r.ms} ms</p>}
              </div>
            </li>
          ))}
        </ul>

        <dl className="vzl-kv vzl-kv-plain vzl-st-notes">
          <div><dt>Como medimos</dt><dd>Do seu navegador, na hora em que a página abre, e de novo a cada minuto enquanto ela estiver visível.</dd></div>
          <div><dt>Sem histórico</dt><dd>A página mostra só o agora. Não há porcentagem de disponibilidade nem registro de incidentes.</dd></div>
          <div><dt>Ajuda</dt><dd>Se algo aparece fora do ar só para você, pode ser a sua conexão. Para falar com a equipe, entre no painel e abra um chamado em <Link to="/suporte" className="vzl-link">Suporte</Link>.</dd></div>
        </dl>
      </div>
    </PublicShell>
  );
}
