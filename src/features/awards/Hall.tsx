import { useEffect, useRef, type ReactNode, type TouchEvent } from "react";
import { Check, ChevronLeft, ChevronRight, CircleHelp, Flag, Gift, Package, Share2, Target, Truck, X } from "lucide-react";
import { Link } from "react-router-dom";
import { PieceArt } from "./PieceArt";
import type { AwardItem } from "./awards-data";
import { CLAIM_STEPS, PACE_WINDOW_DAYS, claimHeadline, claimStepIndex, dailyTarget, formatBRL, goalPercent, maskedBRL, paceEstimate, paceWhen, railFraction, spokenBRL, type PieceState } from "./awardMeta";

/**
 * A coleção das premiações, dentro do popup de tela cheia.
 * À esquerda a vitrine com a peça escolhida (arte desenhada em código, escura, com o valor gravado); à direita a ficha:
 * situação, nome, a barra até a meta, o caminho (quanto falta, o ritmo, o plano por dia) ou o resgate, e o que a pessoa
 * recebe. Embaixo, "Sua jornada": as sete peças numa trilha, com a linha do faturamento.
 * As regras (situação da peça, valores, travas de resgate) vêm prontas da página.
 */
export interface HallProps {
  awards: AwardItem[];
  index: number;
  onSelect: (index: number) => void;
  revenue: number;
  revenueKnown: boolean;
  /** Líquido aprovado nos últimos 30 dias, para a estimativa de ritmo; nulo quando não deu para ler. */
  recent?: number | null;
  claimsKnown: boolean;
  hidden: boolean;
  unlocked: number;
  states: PieceState[];
  /** Falso deixa a sala apagada (reservado; sem abertura, ela já abre acesa). */
  show?: boolean;
  /** Quantos pedidos de resgate a conta tem (aparece no botão "Seus resgates"). */
  claimsCount: number;
  onClaim: (award: AwardItem) => void;
  onShare: (award: AwardItem, state: PieceState) => void;
  /** Abre os bastidores do popup: os resgates ou as regras. */
  onBackstage: (section: "resgates" | "regras") => void;
  onClose: () => void;
  /** Avisos da página (falha ao conferir, peça liberada), mostrados logo abaixo do topo. */
  notice?: ReactNode;
}

function Chip({ children, tone }: { children: ReactNode; tone: "glow" | "dim" }) {
  return <span className="vzm-aw-chip" data-tone={tone}>{children}</span>;
}

export function stateLabel(state: PieceState): string {
  switch (state.kind) {
    case "ready": return "Pronta para resgate";
    case "active": return "Resgate em andamento";
    case "delivered": return "Entregue";
    case "cancelled": return "Resgate cancelado";
    default: return "A conquistar";
  }
}

function stateChip(state: PieceState, isNext: boolean) {
  const label = stateLabel(state);
  if (state.kind === "sealed" && isNext) return <Chip tone="glow"><Target aria-hidden />Sua próxima peça</Chip>;
  switch (state.kind) {
    case "ready": return <Chip tone="glow"><Gift aria-hidden />{label}</Chip>;
    case "active": return <Chip tone="glow"><Truck aria-hidden />{label}</Chip>;
    case "delivered": return <Chip tone="glow"><Check aria-hidden />{label}</Chip>;
    case "cancelled": return <Chip tone="dim">{label}</Chip>;
    default: return <Chip tone="dim"><Target aria-hidden />{label}</Chip>;
  }
}

/** Valor que não quebra de linha no meio ("R$ 100 mil" inteiro). */
const nb = (text: string) => text.replace(/ /g, "\u00a0");

const PLAN_DAYS = [30, 60, 90] as const;

/** O lado direito do palco: o caminho até a peça (quanto falta, o ritmo e o plano por dia), o resgate ou o andamento do pedido. */
function Goal({ award, state, revenue, revenueKnown, recent, claimsKnown, hidden, isNext, before, nextTitle, onClaim, onTrack, onNext }: {
  award: AwardItem; state: PieceState; revenue: number; revenueKnown: boolean; recent: number | null | undefined; claimsKnown: boolean; hidden: boolean;
  /** É a próxima peça da jornada (a que está em andamento). */
  isNext: boolean;
  /** Quantas peças ainda vêm antes desta. */
  before: number;
  nextTitle: string | null;
  onClaim: () => void; onTrack: () => void; onNext: () => void;
}) {
  const missing = Math.max(award.value - revenue, 0);
  const pct = goalPercent(award.value, revenue);
  const canClaim = state.kind === "ready" && revenueKnown && claimsKnown;
  const delivered = state.claim?.delivered_at ? new Date(state.claim.delivered_at).toLocaleDateString("pt-BR") : null;

  if (state.kind === "sealed") {
    if (!revenueKnown) return <p className="vzm-aw-dim">Não foi possível conferir seu faturamento agora, então não dá para dizer quanto falta.</p>;
    const pace = paceEstimate(missing, recent);
    return (
      <>
        <div className="vzm-aw-need">
          <p className="vzm-eyebrow">Faltam</p>
          <p className="vzm-aw-figure vp-num">{maskedBRL(missing, hidden)}</p>
          <p className="vzm-aw-way vp-num">{pct}% do caminho</p>
        </div>
        <dl className="vzm-aw-sheet">
          <div><dt>Meta desta peça</dt><dd className="vp-num">{maskedBRL(award.value, hidden)}</dd></div>
          <div><dt>Seu faturamento</dt><dd className="vp-num">{maskedBRL(revenue, hidden)}</dd></div>
        </dl>

        {pace ? (
          <div className="vzm-aw-pace">
            <p className="vzm-eyebrow">No seu ritmo</p>
            <p className="vzm-aw-pace-when">Você chega nela {paceWhen(pace)}.</p>
            <p className="vzm-aw-fine vp-num">Estimativa pela média dos últimos {PACE_WINDOW_DAYS} dias{hidden ? "" : `, ${formatBRL(Math.round(pace.perDay))} por dia`}.</p>
          </div>
        ) : isNext && recent === 0 ? (
          <div className="vzm-aw-pace">
            <p className="vzm-eyebrow">No seu ritmo</p>
            <p className="vzm-aw-fine">Sem venda aprovada nos últimos {PACE_WINDOW_DAYS} dias, então ainda não dá para estimar uma data.</p>
          </div>
        ) : null}

        {isNext && !hidden && (
          <div className="vzm-aw-plan" role="group" aria-labelledby="gl-plan-label">
            <p className="vzm-eyebrow" id="gl-plan-label">Para chegar em</p>
            <dl>
              {PLAN_DAYS.map((d) => (
                <div key={d}><dt>{d} dias</dt><dd className="vp-num">{formatBRL(Math.ceil(dailyTarget(missing, d)))}<span> por dia</span></dd></div>
              ))}
            </dl>
          </div>
        )}
        {!isNext && before > 0 && (
          <div className="vzm-aw-ahead">
            <p className="vzm-aw-fine">{before === 1 ? "Antes dela vem 1 peça" : `Antes dela vêm ${before} peças`}{nextTitle ? `. A próxima da jornada: ${nextTitle}.` : "."}</p>
            <button type="button" className="vp-ghost" onClick={onNext}>Ver a próxima peça</button>
          </div>
        )}
      </>
    );
  }
  if (state.kind === "ready") {
    return (
      <>
        <p className="vzm-aw-figure vzm-aw-won">É sua.</p>
        <p className="vzm-aw-text">
          {canClaim ? `Você passou de ${spokenBRL(award.value)} em vendas. Informe o endereço de entrega para pedir a sua.` : "Peça liberada, mas não conseguimos conferir seus dados agora. Tente de novo em instantes."}
        </p>
        <button type="button" className="vp-cta vzm-aw-claim" disabled={!canClaim} onClick={onClaim}><Gift className="h-[18px] w-[18px]" />Resgatar esta peça</button>
      </>
    );
  }
  if (state.kind === "cancelled") {
    return (
      <>
        <p className="vzm-aw-dim">
          O resgate desta peça foi cancelado e não dá para pedir de novo pela plataforma. {state.claim?.admin_notes ? "Se algo não estiver certo, fale com o suporte para reabrir." : "Fale com o suporte para entender o motivo ou reabrir."}
        </p>
        {state.claim?.admin_notes && <p className="vzm-aw-text">Motivo: {state.claim.admin_notes}</p>}
        <Link to="/suporte" className="vp-ghost vzm-aw-gap">Falar com o suporte</Link>
      </>
    );
  }
  const stepNow = state.claim ? claimStepIndex(state.claim.status) : 0;
  return (
    <>
      <p className="vzm-aw-status">{state.kind === "delivered" ? "Já está com você." : state.claim ? claimHeadline(state.claim) : stateLabel(state)}</p>
      {state.kind === "active" && (
        <ol className="vzm-aw-track" aria-label="Etapas do resgate">
          {CLAIM_STEPS.map((st, i) => (
            <li key={st.id} data-done={i <= stepNow ? "" : undefined} aria-current={i === stepNow ? "step" : undefined}>{st.label}</li>
          ))}
        </ol>
      )}
      <p className="vzm-aw-dim">
        {state.kind === "delivered" && delivered
          ? `Entregue em ${delivered}.`
          : state.claim?.tracking_code
            ? `Rastreio ${state.claim.tracking_carrier ? `${state.claim.tracking_carrier} ` : ""}${state.claim.tracking_code}.`
            : "Você acompanha cada etapa em Seus resgates."}
      </p>
      <button type="button" className="vp-ghost vzm-aw-gap" onClick={onTrack}><Truck className="h-[18px] w-[18px]" />Acompanhar resgate</button>
    </>
  );
}

/** "R$ 442 mil", "R$ 9,9 mi": quanto falta, curto o bastante para caber embaixo da miniatura. */
export function shortMissing(value: number): string {
  if (value >= 1_000_000) return `R$ ${(Math.floor(value / 100_000) / 10).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (value >= 1_000) return `R$ ${Math.ceil(value / 1_000).toLocaleString("pt-BR")} mil`;
  return `R$ ${Math.ceil(value).toLocaleString("pt-BR")}`;
}

function shelfCaption(state: PieceState, isNext: boolean, pct: number, missing: number | null): string {
  if (state.kind === "sealed") return isNext && pct > 0 ? `${pct}% da meta` : missing == null ? "A conquistar" : `Faltam ${shortMissing(missing)}`;
  return state.kind === "ready" ? "Pronta" : state.kind === "active" ? "A caminho" : state.kind === "delivered" ? "Entregue" : "Cancelado";
}

/**
 * Onde o faturamento cai na linha da prateleira (0 a 1 da largura). A linha sai da borda esquerda (primeira venda)
 * e cada peça fica no meio da sua coluna, então o primeiro trecho tem metade do tamanho dos outros.
 */
export function shelfX(fraction: number, pieces: number): number {
  if (pieces <= 0) return 0;
  const f = Math.min(Math.max(fraction, 0), 1);
  return f <= 1 / pieces ? f / 2 : (f * pieces - 0.5) / pieces;
}

/** "Sua jornada": as peças numa trilha, com a situação de cada uma e a linha acesa até o faturamento. */
function Shelf({ awards, states, index, revenue, revenueKnown, hidden, onSelect }: Pick<HallProps, "awards" | "states" | "index" | "revenue" | "revenueKnown" | "hidden" | "onSelect">) {
  const n = awards.length;
  const scroller = useRef<HTMLDivElement>(null);
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const fill = revenueKnown ? shelfX(railFraction(awards.map((a) => a.value), revenue), n) : 0;
  const nextId = awards.find((a) => revenue < a.value)?.id;

  // Em tela estreita a trilha rola de lado: mantém a peça escolhida à vista, sem mexer na rolagem do popup.
  useEffect(() => {
    const box = scroller.current, el = cells.current[index];
    if (!box || !el || box.scrollWidth <= box.clientWidth) return;
    const b = box.getBoundingClientRect(), r = el.getBoundingClientRect();
    const left = r.left - b.left + box.scrollLeft + r.width / 2 - box.clientWidth / 2;
    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollTo({ left: Math.max(left, 0), behavior: reduce ? "auto" : "smooth" });
  }, [index]);

  return (
    <nav className="vzm-aw-shelf" aria-label="Sua jornada">
      <div className="vzm-aw-shelf-head" aria-hidden>
        <span className="vzm-eyebrow">Sua jornada</span>
        <span className="vzm-aw-shelf-sum vp-num">{revenueKnown ? `${maskedBRL(revenue, hidden)} em vendas` : "Faturamento indisponível"}</span>
      </div>
      <div ref={scroller} className="vzm-aw-shelf-scroll">
        <div className="vzm-aw-shelf-inner" style={{ minWidth: `${n * 132}px` }}>
          <div className="vzm-aw-rail" aria-hidden style={{ right: `${(0.5 / n) * 100}%` }}>
            <span className="vzm-aw-rail-fill" style={{ width: `${(fill / (1 - 0.5 / n)) * 100}%` }} />
            {revenueKnown && <span className="vzm-aw-rail-you" style={{ left: `${(fill / (1 - 0.5 / n)) * 100}%` }} />}
          </div>
          <ol style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
            {awards.map((a, i) => {
              const s = states[i];
              const cap = shelfCaption(s, nextId === a.id, revenueKnown ? goalPercent(a.value, revenue) : 0, revenueKnown && !hidden ? Math.max(a.value - revenue, 0) : null);
              return (
                <li key={a.id}>
                  <button
                    type="button"
                    ref={(el) => { cells.current[i] = el; }}
                    className="vzm-aw-cell"
                    onClick={() => onSelect(i)}
                    aria-current={i === index ? "true" : undefined}
                    aria-label={`${a.title}, ${a.label}. ${cap}`}
                    data-on={s.unlocked ? "" : undefined}
                  >
                    <span className="vzm-aw-cell-art" aria-hidden><PieceArt award={a} sealed={!s.unlocked} decorative className="vzm-aw-mini" /></span>
                    <span className="vzm-aw-cell-dot" aria-hidden>{s.unlocked ? <Check strokeWidth={3.5} /> : null}</span>
                    <span className="vzm-aw-cell-label vp-num">{a.label}</span>
                    <span className="vzm-aw-cell-note" data-strong={s.kind === "ready" || s.kind === "active" || nextId === a.id ? "" : undefined}>{cap}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </nav>
  );
}

/** A barra até a meta da peça (só quando o faturamento foi conferido). */
function GoalBar({ pct, title }: { pct: number; title: string }) {
  return (
    <div className="vzm-aw-bar" role="progressbar" aria-label={`Progresso até ${title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
      <span className="vzm-aw-bar-fill" style={{ width: `${pct}%` }} />
      {[25, 50, 75].map((t) => <i key={t} style={{ left: `${t}%` }} data-on={pct >= t ? "" : undefined} />)}
    </div>
  );
}

export function Hall(p: HallProps) {
  const award = p.awards[p.index];
  const state = p.states[p.index];
  const sealed = state.kind === "sealed";
  const show = p.show !== false;
  const go = (delta: number) => { const i = p.index + delta; if (i >= 0 && i < p.awards.length) p.onSelect(i); };

  // A próxima peça da jornada é a primeira que o faturamento ainda não alcançou; o plano por dia só aparece nela.
  const nextIndex = p.revenueKnown ? p.awards.findIndex((a) => p.revenue < a.value) : -1;
  const before = nextIndex >= 0 ? Math.max(p.index - nextIndex, 0) : 0;
  const pct = goalPercent(award.value, p.revenue);

  // As setas do teclado trocam de peça com o foco em qualquer lugar do popup, menos quando outra coisa está por cima
  // (os bastidores, o diálogo de resgate) ou quando a pessoa está digitando.
  const root = useRef<HTMLElement>(null);
  const step = useRef(go); step.current = go;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = root.current;
      if (!el || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
      if (el.closest("[inert]")) return;
      const active = document.activeElement;
      const home = el.closest('[role="dialog"]') ?? el;
      if (active && active !== document.body && !home.contains(active)) return;
      if (active instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) return;
      step.current(e.key === "ArrowLeft" ? -1 : 1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Arrastar de lado na vitrine (celular) troca de peça.
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: TouchEvent) => { const t = e.touches[0]; touch.current = { x: t.clientX, y: t.clientY }; };
  const onTouchEnd = (e: TouchEvent) => {
    const s = touch.current; touch.current = null;
    const t = e.changedTouches[0];
    if (!s || !t) return;
    const dx = t.clientX - s.x, dy = t.clientY - s.y;
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    go(dx < 0 ? 1 : -1);
  };

  return (
    <section ref={root} className="vzm-aw-hall" data-show={show ? "true" : "false"} aria-roledescription="carrossel" aria-label="Sala de conquistas">
      <header className="vzm-aw-top">
        <div className="vzm-aw-brand">
          <h1 id="gl-heading">Premiações</h1>
          <p>{p.unlocked === 0 ? `${p.awards.length} peças para conquistar` : `${p.unlocked} de ${p.awards.length} peças conquistadas`}</p>
        </div>
        <dl className="vzm-aw-count">
          <dt className="vzm-eyebrow">Faturamento contado</dt>
          <dd className="vp-num">{p.revenueKnown ? maskedBRL(p.revenue, p.hidden) : "Indisponível"}</dd>
        </dl>
        <div className="vzm-aw-links">
          <Link to="/premiacoes?tab=corrida" className="vzm-aw-tool"><Flag aria-hidden />Corrida de faturamento</Link>
          <button type="button" className="vzm-aw-tool" onClick={() => p.onBackstage("resgates")}>
            <Package aria-hidden />Seus resgates{p.claimsCount > 0 && <span className="vzm-aw-badge vp-num">{p.claimsCount}</span>}
          </button>
          <button type="button" className="vzm-aw-tool" onClick={() => p.onBackstage("regras")}><CircleHelp aria-hidden />Como funciona</button>
        </div>
        <div className="vzm-aw-tools">
          <button type="button" className="vzm-aw-icon" onClick={() => p.onShare(award, state)} aria-label={state.unlocked ? "Compartilhar conquista" : "Compartilhar meta"} title="Compartilhar"><Share2 /></button>
          <button type="button" className="vzm-aw-icon" onClick={p.onClose} aria-label="Fechar premiações" title="Fechar"><X /></button>
        </div>
      </header>

      {p.notice && <div className="vzm-aw-notice">{p.notice}</div>}
      <p className="sr-only" aria-live="polite">Peça {p.index + 1} de {p.awards.length}: {award.title}. {stateLabel(state)}.</p>

      <div className="vzm-aw-main">
        <div className="vzm-aw-case" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} style={{ ["--glow" as string]: award.glow }}>
          <div className="vzm-aw-case-meta" aria-hidden>
            <span className="vp-num">{String(p.index + 1).padStart(2, "0")} / {String(p.awards.length).padStart(2, "0")}</span>
            <span>{award.reference}</span>
          </div>
          <div key={award.id} className="vzm-aw-piece">
            <PieceArt award={award} sealed={sealed} />
          </div>
          <div className="vzm-aw-floor" aria-hidden />
          <button type="button" className="vzm-aw-arrow" data-side="l" aria-label="Peça anterior" disabled={p.index === 0} onClick={() => go(-1)}><ChevronLeft /></button>
          <button type="button" className="vzm-aw-arrow" data-side="r" aria-label="Próxima peça" disabled={p.index === p.awards.length - 1} onClick={() => go(1)}><ChevronRight /></button>
        </div>

        <div className="vzm-aw-sheet-col">
          <div key={`id-${award.id}`} className="vzm-aw-id vzm-aw-swap">
            {stateChip(state, p.index === nextIndex)}
            <h2 className="vzm-aw-title">{award.title}</h2>
            <p className="vzm-aw-sub">{award.tier ? `${award.tier}, a` : "A"} partir de {nb(spokenBRL(award.value))} em vendas</p>
          </div>

          {p.revenueKnown && <GoalBar pct={pct} title={award.title} />}

          <div key={`goal-${award.id}`} className="vzm-aw-goal vzm-aw-swap" data-kind={state.kind}>
            <Goal
              award={award} state={state} revenue={p.revenue} revenueKnown={p.revenueKnown} recent={p.recent} claimsKnown={p.claimsKnown} hidden={p.hidden}
              isNext={p.index === nextIndex} before={before} nextTitle={nextIndex >= 0 ? p.awards[nextIndex].title : null}
              onClaim={() => p.onClaim(award)} onTrack={() => p.onBackstage("resgates")} onNext={() => p.onSelect(nextIndex)}
            />
          </div>

          {(award.description || award.rewards.length > 0 || award.phrase) && (
            <div key={`about-${award.id}`} className="vzm-aw-about vzm-aw-swap">
              {award.rewards.length > 0 && (
                <>
                  <p className="vzm-eyebrow" id="gl-perks-label">O que você recebe</p>
                  <ul aria-labelledby="gl-perks-label" className="vzm-aw-perks">
                    {award.rewards.map((r) => (
                      <li key={r}><Check aria-hidden /><span>{r}</span></li>
                    ))}
                  </ul>
                </>
              )}
              {award.description && <p className="vzm-aw-desc">{award.description}</p>}
              {award.phrase && <p className="vzm-aw-phrase">“{award.phrase}”</p>}
            </div>
          )}
        </div>
      </div>

      <Shelf awards={p.awards} states={p.states} index={p.index} revenue={p.revenue} revenueKnown={p.revenueKnown} hidden={p.hidden} onSelect={p.onSelect} />
    </section>
  );
}
