import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ChevronDown, Sparkles, Trophy, X } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { usePrivacyMode } from "@/hooks/usePrivacyMode";
import { ClaimDialog } from "@/features/awards/ClaimDialog";
import { ClaimsList } from "@/features/awards/ClaimsList";
import { GalaPopup } from "@/features/awards/GalaPopup";
import { Hall } from "@/features/awards/Hall";
import type { AwardItem } from "@/features/awards/awards-data";
import { newlyUnlocked, pieceState, type PieceState } from "@/features/awards/awardMeta";
import { useAwards } from "@/features/awards/use-awards";
import "@/styles/vz-conta.css";

const HOW = [
  { title: "O que conta", text: "O valor líquido das suas vendas aprovadas, já descontadas as taxas. Vendas de teste não entram na conta." },
  { title: "Como pedir", text: "Quando uma peça é liberada, o botão de resgate aparece ao lado dela. Você informa o endereço, revisa e confirma. Cada peça pode ser pedida uma vez por conta." },
  { title: "Acompanhamento", text: "Cada mudança de etapa chega como notificação, e o rastreio aparece em Seus resgates assim que a equipe informar." },
  { title: "Endereço errado?", text: "Depois do pedido, só o suporte consegue alterar o endereço. Fale com a gente antes do envio." },
] as const;

const SEEN_KEY = (userId: string) => `vp-awards-seen:${userId}`;
type Backstage = "resgates" | "regras";

/**
 * Premiações é um popup de tela cheia, não uma página: a rota `/premiacoes` só existe para ele ter endereço
 * (links, notificações, voltar do navegador). Fechar devolve a pessoa para onde ela estava.
 */
export default function Premiacoes() {
  const a = useAwards();
  const { hidden } = usePrivacyMode();
  const navigate = useNavigate();
  const location = useLocation();
  const { awards, claims, revenue, loading, errors } = a;

  const states: PieceState[] = useMemo(() => awards.map((x) => pieceState(x, revenue, claims)), [awards, revenue, claims]);
  const revenueKnown = !errors.revenue;
  const claimsKnown = !errors.claims;

  const [index, setIndex] = useState(0);
  const touched = useRef(false);
  const [claimFor, setClaimFor] = useState<AwardItem | null>(null);
  const [backstage, setBackstage] = useState<Backstage | null>(null);

  // Peças que passaram a valer desde a última visita ganham um aviso (uma vez). Na primeira visita só registra o estado.
  const [fresh, setFresh] = useState<AwardItem[]>([]);
  const userId = a.user?.id;
  const unlockedKey = awards.filter((_, i) => states[i]?.unlocked).map((x) => x.id).join(",");
  useEffect(() => {
    if (loading || !userId || errors.revenue || awards.length === 0) return;
    try {
      const ids = unlockedKey ? unlockedKey.split(",") : [];
      const raw = localStorage.getItem(SEEN_KEY(userId));
      const added = newlyUnlocked(raw, ids);
      // Só acumula: uma peça já comemorada não volta a ser novidade se o faturamento oscilar (estorno, por exemplo).
      localStorage.setItem(SEEN_KEY(userId), [...new Set([...(raw ? raw.split(",") : []), ...ids])].filter(Boolean).join(","));
      if (added && added.length > 0) setFresh(awards.filter((x) => added.includes(x.id)));
    } catch { /* sem armazenamento: sem aviso, a sala continua igual */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, userId, errors.revenue, unlockedKey]);

  // Abre na peça que pede ação: a que dá para resgatar, senão a próxima da jornada.
  useEffect(() => {
    if (loading || touched.current || awards.length === 0) return;
    const ready = states.findIndex((s) => s.kind === "ready");
    const next = a.next ? awards.findIndex((x) => x.id === a.next?.id) : awards.length - 1;
    setIndex(ready >= 0 ? ready : Math.max(next, 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, awards, a.next?.id, states.map((s) => s.kind).join(",")]);

  const safeIndex = Math.min(index, Math.max(awards.length - 1, 0));
  const select = useCallback((i: number) => {
    if (i < 0 || i >= awards.length) return;
    touched.current = true;
    setIndex(i);
  }, [awards.length]);

  // Fechar volta para a tela de onde a pessoa veio; quem abriu o endereço direto vai para o Início.
  const close = useCallback(() => {
    if (location.key !== "default") navigate(-1);
    else navigate("/dashboard", { replace: true });
  }, [location.key, navigate]);

  // Os bastidores abrem na parte pedida (resgates ou regras).
  useEffect(() => {
    if (!backstage) return;
    const id = window.requestAnimationFrame(() => {
      document.getElementById(backstage === "regras" ? "como-funciona" : "resgates")?.scrollIntoView({ block: "start" });
    });
    return () => window.cancelAnimationFrame(id);
  }, [backstage]);

  const share = async (award: AwardItem, state: PieceState) => {
    const text = state.unlocked ? `Conquistei a peça ${award.title} na CoinPag.` : `Minha próxima meta na CoinPag: ${award.title}.`;
    try {
      if (navigator.share) { await navigator.share({ title: `CoinPag: ${award.title}`, text }); return; }
      await navigator.clipboard.writeText(text);
      toast.success("Texto copiado");
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") toast.error("Não foi possível compartilhar. Copie o texto manualmente.");
    }
  };

  const hasProblem = errors.revenue || errors.tiers || a.revenueCapped;

  const notice = hasProblem ? (
    <div role="alert" className="vzm-aw-note" data-tone="warn">
      <AlertTriangle aria-hidden />
      <p>
        <b>{errors.revenue ? "Não foi possível conferir seu faturamento." : errors.tiers ? "Mostrando as peças padrão." : "Parte do seu histórico ficou de fora da soma."}</b>{" "}
        {errors.revenue
          ? "Enquanto isso, os resgates ficam bloqueados para não mostrar um valor errado."
          : errors.tiers
            ? "Não conseguimos carregar as peças atualizadas agora. O valor e a imagem de alguma peça podem estar diferentes do combinado."
            : "Seu histórico é maior do que conseguimos somar aqui, então o total pode estar abaixo do real. Fale com o suporte para conferir."}
      </p>
      {(errors.revenue || errors.tiers) && <button type="button" className="vp-ghost" onClick={() => { void a.reload(); }}>Tentar de novo</button>}
    </div>
  ) : fresh.length > 0 ? (
    <div role="status" className="vzm-aw-note">
      <Sparkles aria-hidden />
      <p><b>{fresh.length === 1 ? "Peça liberada desde a sua última visita:" : "Peças liberadas desde a sua última visita:"}</b> {fresh.map((x) => x.title).join(", ")}.</p>
      <button type="button" className="vp-ghost" onClick={() => { select(awards.findIndex((x) => x.id === fresh[0].id)); setFresh([]); }}>Ver a peça</button>
      <button type="button" className="vzm-aw-icon" aria-label="Dispensar aviso" onClick={() => setFresh([])}><X /></button>
    </div>
  ) : undefined;

  return (
    <>
      <GalaPopup
        onEscape={() => { if (backstage) setBackstage(null); else close(); }}
        onBackstageClose={() => setBackstage(null)}
        backstage={backstage && (
          <>
            <ClaimsList claims={claims} awards={awards} loading={loading} failed={errors.claims} onRetry={() => { void a.reload(); }} />
            <section className="vp-sheet scroll-mt-4 p-5 sm:p-7" aria-labelledby="como-funciona">
              <h2 id="como-funciona" className="text-[18px] font-semibold tracking-[-0.02em] text-foreground">Como funciona</h2>
              <div className="mt-2 divide-y divide-border">
                {HOW.map(({ title, text }, i) => (
                  <details key={title} className="group py-4" open={i === 0 || backstage === "regras"}>
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-[10px] text-[14.5px] font-medium text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                      {title}
                      <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
                    </summary>
                    <p className="mt-2 max-w-[70ch] text-[14.5px] leading-relaxed text-muted-foreground">
                      {text}
                      {title === "Endereço errado?" && <> <Link to="/suporte" className="font-semibold text-primary hover:underline">Abrir o suporte</Link></>}
                    </p>
                  </details>
                ))}
              </div>
            </section>
          </>
        )}
      >
        {loading ? (
          <div className="vzm-aw-hall" data-show="true" aria-busy="true">
            <header className="vzm-aw-top">
              <div className="vzm-aw-brand"><h1 id="gl-heading">Premiações</h1><p>Carregando as peças</p></div>
              <div className="vzm-aw-tools"><button type="button" className="vzm-aw-icon" onClick={close} aria-label="Fechar premiações"><X /></button></div>
            </header>
            <div className="vzm-aw-main" aria-hidden><div className="vzm-aw-case vp-skel" /><div className="vzm-aw-sheet-col"><span className="vp-skel block h-6 w-40" /><span className="vp-skel block h-9 w-64" /><span className="vp-skel block h-2 w-full" /></div></div>
          </div>
        ) : awards.length === 0 ? (
          <div className="vzm-aw-hall" data-show="true">
            <header className="vzm-aw-top">
              <div className="vzm-aw-brand"><h1 id="gl-heading">Premiações</h1></div>
              <div className="vzm-aw-tools"><button type="button" className="vzm-aw-icon" onClick={close} aria-label="Fechar premiações"><X /></button></div>
            </header>
            <div className="vzm-aw-empty">
              <Trophy aria-hidden />
              <h2>Nenhuma premiação disponível</h2>
              <p>As peças estão em preparação. Assim que forem abertas, elas aparecem aqui.</p>
              {notice}
            </div>
          </div>
        ) : (
          <Hall
            awards={awards}
            index={safeIndex}
            onSelect={select}
            revenue={revenue}
            revenueKnown={revenueKnown}
            recent={a.recent}
            claimsKnown={claimsKnown}
            hidden={hidden}
            unlocked={a.unlocked}
            states={states}
            claimsCount={errors.claims ? 0 : claims.length}
            onClaim={setClaimFor}
            onShare={(x, s) => { void share(x, s); }}
            onBackstage={setBackstage}
            onClose={close}
            notice={notice}
          />
        )}
      </GalaPopup>
      <ClaimDialog
        award={claimFor}
        onOpenChange={(o) => { if (!o) setClaimFor(null); }}
        onCreated={(claim) => { a.setClaims((cur) => [claim, ...cur.filter((c) => c.id !== claim.id)]); window.setTimeout(() => setBackstage("resgates"), 350); }}
        onConflict={() => { void a.reload(); }}
      />
    </>
  );
}
