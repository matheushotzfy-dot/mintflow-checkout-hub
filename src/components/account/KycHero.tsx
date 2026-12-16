import { Link } from "react-router-dom";
import { BadgeCheck, Ban, Check, Clock3, ShieldAlert, ShieldX, type LucideIcon } from "lucide-react";
import { Notice } from "@/components/seller-ui/studio";
import { kycSteps, type KycInfo, type KycKey } from "./accountMeta";

const ICON: Record<KycKey, LucideIcon> = { approved: BadgeCheck, pending: ShieldAlert, pending_review: Clock3, rejected: ShieldX, blocked: Ban };

/**
 * Situação da verificação: o que está acontecendo e, embaixo, a trilha das três etapas
 * (documentos, análise, saques) com a etapa atual marcada.
 */
export function KycHero({ info, reason, sent, required, checking }: { info: KycInfo; reason: string | null; sent: number; required: number; checking: boolean }) {
  const Icon = ICON[info.key];
  const steps = kycSteps(info.key, sent, required);
  const showSteps = info.key !== "blocked";

  return (
    <section className="vzm-status" data-tone={info.tone} aria-labelledby="account-kyc">
      <div className="vzm-status-top">
        <span className="vzm-status-icon" aria-hidden><Icon /></span>
        <div className="min-w-0 flex-1">
          <p className="vzm-eyebrow">Verificação de identidade</p>
          <h2 id="account-kyc" className="vzm-status-title">{info.title}</h2>
          <p className="vzm-status-text">{info.text}</p>
        </div>
        {info.key === "blocked" && <Link to="/suporte" className="vp-cta shrink-0">Falar com o suporte</Link>}
      </div>

      {info.key === "rejected" && (
        <Notice tone="warn" className="vzm-status-note" icon={<ShieldX className="h-[18px] w-[18px]" />} title="O que a equipe apontou">
          {reason?.trim() ? <span className="whitespace-pre-line">{reason.trim()}</span> : "A equipe não deixou um motivo. Confira se as fotos estão nítidas, inteiras e sem reflexo, e envie de novo."}
        </Notice>
      )}

      {showSteps && (
        <ol className="vzm-track" aria-label="Etapas da verificação">
          {steps.map((s, i) => (
            <li key={s.key} data-state={s.state} aria-current={s.state === "current" ? "step" : undefined}>
              <span className="vzm-track-mark" aria-hidden>{s.state === "done" ? <Check strokeWidth={3} /> : String(i + 1).padStart(2, "0")}</span>
              <span className="min-w-0">
                <span className="vzm-track-label">{s.label}</span>
                <span className="vzm-track-note">{s.key === "docs" && s.state === "current" && checking ? "Conferindo…" : s.note}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
