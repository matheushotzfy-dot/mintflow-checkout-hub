import { useEffect, useState } from "react";
import { Crown } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Face } from "./Face";
import {
  countdownTarget, elapsedFraction, formatCents, formatCentsExact, formatRaceDate, ordinal, racePhase, spokenTime, timeParts,
  type Leader, type Race, type RacePhase,
} from "./raceMeta";

const PHASE_LABEL: Record<RacePhase, string> = { live: "Ao vivo", ended: "Encerrada", upcoming: "Começa em breve" };

/** Relógio da temporada: ticka sozinho a cada segundo, sem renderizar a página inteira. */
function Clock({ race }: { race: Race }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const target = countdownTarget(race, now);
  if (target === null) return null;
  const ms = Math.max(0, target - now);
  const t = timeParts(ms);
  const upcoming = racePhase(race, now) === "upcoming";
  const cells: Array<[string, number]> = [["Dias", t.d], ["Horas", t.h], ["Min", t.m], ["Seg", t.s]];
  return (
    <div role="timer" aria-label={`${upcoming ? "Começa em" : "Termina em"} ${spokenTime(ms)}`}>
      <p className="vr-label mb-2.5">{upcoming ? "Começa em" : "Termina em"}</p>
      <div className="vr-clock" aria-hidden>
        {cells.map(([k, v]) => (
          <div key={k}><b>{String(v).padStart(2, "0")}</b><span>{k}</span></div>
        ))}
      </div>
    </div>
  );
}

function Step({ l, mine, hidden, delay, reduce }: { l: Leader; mine: boolean; hidden: boolean; delay: number; reduce: boolean }) {
  const first = l.rank_position === 1;
  const height = first ? 132 : l.rank_position === 2 ? 100 : 76;
  const value = mine ? (hidden ? "R$ ••••" : formatCentsExact(l.revenue_cents)) : formatCents(l.revenue_cents);
  return (
    <motion.li
      className="vr-place"
      data-rank={l.rank_position}
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay, ease: "easeOut" }}
    >
      <div className="vr-place-who">
        <span className="vr-ring" data-first={first}>
          <Face name={l.seller_name} src={l.seller_avatar} size={first ? 56 : 44} tone="dark" />
          {first && <span aria-hidden className="vr-crown"><Crown /></span>}
        </span>
        <p className="vr-place-name">{l.seller_name}</p>
        <p className="vr-place-value vp-num">{value}</p>
        <div className="h-5">{mine && <span className="vr-me">Você</span>}</div>
      </div>
      <div className="vr-step" data-rank={l.rank_position} style={{ height }}>
        <b aria-label={`${ordinal(l.rank_position)} lugar`}>{l.rank_position}</b>
      </div>
    </motion.li>
  );
}

export function Podium({ leaders, userId, hidden }: { leaders: Leader[]; userId: string | null | undefined; hidden: boolean }) {
  const reduce = !!useReducedMotion();
  const by = (n: number) => leaders.find((l) => l.rank_position === n);
  const order = [by(2), by(1), by(3)].filter(Boolean) as Leader[];
  return (
    <ol className="vr-podium" aria-label="Os três primeiros colocados">
      {order.map((l) => (
        <Step key={`${l.rank_position}-${l.seller_name}`} l={l} mine={!!userId && l.seller_id === userId} hidden={hidden} reduce={reduce} delay={l.rank_position === 1 ? 0.08 : 0} />
      ))}
    </ol>
  );
}

export function Arena({ race, phase, leaders, userId, hidden, logo, participants }: {
  race: Race; phase: RacePhase; leaders: Leader[]; userId: string | null | undefined; hidden: boolean; logo?: string | null; participants: number;
}) {
  const elapsed = elapsedFraction(race, Date.now()) * 100;
  const empty = leaders.length === 0;
  return (
    <section className="vr-arena" aria-labelledby="corrida-titulo">
      <div className="vr-arena-top">
        <div className="min-w-0">
          <span className="vr-chip" data-phase={phase}><i aria-hidden />{PHASE_LABEL[phase]}</span>
          <div className="mt-3 flex items-center gap-3">
            {logo && <img src={logo} alt="" className="h-11 w-11 shrink-0 rounded-[10px] object-contain" />}
            <h2 id="corrida-titulo" className="vr-title">{race.title}</h2>
          </div>
          {race.description && <p className="vr-desc">{race.description}</p>}
          <div className="vr-time">
            <div className="vr-meter" role="img" aria-label={`${Math.round(elapsed)}% do tempo da temporada`}><span style={{ width: `${elapsed}%` }} /></div>
            <div className="vr-time-ends vp-num">
              <span>{formatRaceDate(race.starts_at, "time")}</span>
              <span>{formatRaceDate(race.ends_at, "time")}</span>
            </div>
          </div>
        </div>
        {phase === "ended" ? (
          <div className="vr-ended">
            <p className="vr-label">Temporada encerrada</p>
            <p className="vr-ended-date">{formatRaceDate(race.ends_at, "long")}</p>
            <p className="vr-ended-sub">{participants === 0 ? "Ninguém pontuou nesta temporada." : `${participants} ${participants === 1 ? "participante" : "participantes"} no ranking final.`}</p>
          </div>
        ) : (
          <Clock race={race} />
        )}
      </div>

      <div className="vr-arena-floor">
        {empty ? (
          <div className="vr-empty">
            <p className="vr-empty-title">O pódio ainda está vazio</p>
            <p className="vr-empty-text">
              {phase === "ended" ? "A temporada terminou sem vendas registradas." : phase === "upcoming" ? "O pódio aparece quando a temporada começar e as primeiras vendas forem aprovadas." : "O pódio aparece assim que as primeiras vendas aprovadas entrarem na temporada."}
            </p>
          </div>
        ) : (
          <Podium leaders={leaders} userId={userId} hidden={hidden} />
        )}
      </div>
    </section>
  );
}
