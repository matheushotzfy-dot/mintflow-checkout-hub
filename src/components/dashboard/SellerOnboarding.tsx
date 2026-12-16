/**
 * SellerOnboarding — checklist de ativação da conta do seller.
 *
 * Regra principal: contas já aprovadas pelo time NUNCA veem este bloco.
 * O status do perfil é a fonte de verdade — a listagem de documentos no
 * storage é apenas um indicador auxiliar (pode falhar por RLS/latência e
 * não deve, sozinha, manter o aviso na tela).
 */
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { useKycStatus } from "@/hooks/useKycStatus";
import { ArrowRight, Check, Fingerprint, Landmark, ShieldCheck, Sparkles, UserRound, X } from "lucide-react";

type StepState = "done" | "pending";

interface Step {
  id: string;
  label: string;
  desc: string;
  icon: typeof UserRound;
  to: string;
  state: StepState;
}

export function SellerOnboarding() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const kyc = useKycStatus();
  const [hasDocs, setHasDocs] = useState<boolean | null>(null);
  const [hasPayout, setHasPayout] = useState<boolean | null>(null);
  const [dismissed, setDismissed] = useState(false);

  // O seller pode fechar o cartão; a escolha fica salva por conta neste navegador.
  const dismissKey = user?.id ? `vp_onboarding_dismissed_${user.id}` : null;

  useEffect(() => {
    if (!dismissKey) return;
    try {
      setDismissed(window.localStorage.getItem(dismissKey) === "1");
    } catch {
      setDismissed(false);
    }
  }, [dismissKey]);

  const handleDismiss = () => {
    setDismissed(true);
    if (!dismissKey) return;
    try {
      window.localStorage.setItem(dismissKey, "1");
    } catch {
      // Sem storage disponível: o fechamento vale só para esta sessão.
    }
  };

  // Conta aprovada = ativação concluída. Nada é buscado nem exibido.
  const approved = kyc.approved;


  useEffect(() => {
    if (!user?.id || approved) return;
    let active = true;

    (async () => {
      try {
        const [docs, bank, pix] = await Promise.all([
          supabase.storage.from("kyc-documents").list(`${user.id}`),
          supabase.from("bank_accounts").select("id").eq("user_id", user.id).limit(1),
          supabase.from("pix_keys").select("id").eq("user_id", user.id).limit(1),
        ]);
        if (!active) return;
        setHasDocs((docs.data?.length ?? 0) > 0);
        setHasPayout(((bank.data?.length ?? 0) + (pix.data?.length ?? 0)) > 0);
      } catch {
        if (!active) return;
        setHasDocs(false);
        setHasPayout(false);
      }
    })();

    return () => { active = false; };
  }, [user?.id, approved]);

  const steps = useMemo<Step[]>(() => {
    const profileDone = Boolean(profile?.full_name && (profile?.phone || profile?.document_number || profile?.document_number_masked));
    const inReview = profile?.account_status === "pending_review";
    return [
      {
        id: "perfil",
        label: "Perfil e contato",
        desc: "Nome, telefone e documento",
        icon: UserRound,
        to: "/perfil",
        state: profileDone ? "done" : "pending",
      },
      {
        id: "kyc",
        label: "Identidade (KYC)",
        desc: "Documento com foto e selfie",
        icon: Fingerprint,
        to: "/perfil?tab=identidade&scrollTo=kyc",
        state: hasDocs || inReview ? "done" : "pending",
      },
      {
        id: "payout",
        label: "Recebimento",
        desc: "Conta bancária ou chave PIX",
        icon: Landmark,
        to: "/financeiro/config",
        state: hasPayout ? "done" : "pending",
      },
      {
        id: "ativacao",
        label: "Liberação final",
        desc: inReview ? "Em análise pelo nosso time" : "Aprovação da equipe CoinPag",
        icon: ShieldCheck,
        to: "/perfil?tab=identidade",
        state: "pending",
      },
    ];
  }, [profile?.full_name, profile?.phone, profile?.document_number, profile?.account_status, hasDocs, hasPayout]);

  // Fonte única de verdade: só renderiza quando o perfil resolveu E não está aprovado.
  if (!kyc.resolved || !kyc.showOnboarding || !profile) return null;
  if (hasDocs === null || hasPayout === null) return null;
  if (dismissed) return null;

  const doneCount = steps.filter((s) => s.state === "done").length;
  const pct = Math.round((doneCount / steps.length) * 100);
  const next = steps.find((s) => s.state === "pending");
  const inReview = kyc.inReview;
  const rejected = kyc.rejected;


  const headline = rejected
    ? "Precisamos revisar seus documentos"
    : inReview
      ? "Estamos analisando sua conta"
      : "Falta pouco para você começar a vender";

  const sub = rejected
    ? "Alguma informação não pôde ser validada. Reenvie os documentos para liberarmos sua conta."
    : inReview
      ? "Seu envio está na fila de verificação. Assim que aprovado, vendas e saques são liberados automaticamente."
      : "Conclua as etapas abaixo para liberar recebimentos, saques e todas as ferramentas da plataforma.";

  return (
    <section className="vzs-h-panel relative overflow-hidden" aria-label="Ativação da conta">
      <header className="flex flex-col gap-3 px-[18px] py-4 pr-12 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:pr-14">
        <div className="flex min-w-0 items-start gap-3">
          <span className="vzs-glyph" data-size="sm" data-tone={rejected ? "danger" : "primary"}>
            {rejected ? <ShieldCheck /> : <Sparkles />}
          </span>
          <div className="min-w-0">
            <p className="text-[14px] font-semibold leading-tight tracking-[-0.01em] text-foreground">{headline}</p>
            <p className="mt-1 text-[12.5px] leading-snug text-muted-foreground">{sub}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 sm:shrink-0">
          <div className="flex flex-1 items-center gap-2 sm:flex-none">
            <span className="vzs-meter !mt-0 w-full min-w-[80px] sm:w-28" aria-hidden>
              <span style={{ width: `${pct}%`, background: rejected ? "hsl(var(--destructive))" : undefined }} />
            </span>
            <span className="font-mono text-[12px] tabular-nums text-muted-foreground">{doneCount}/{steps.length}</span>
          </div>
          {next && (
            <Link to={rejected ? "/perfil?tab=identidade&scrollTo=kyc" : next.to} className="vp-cta !h-9 px-3.5 text-[13px]">
              {rejected ? "Reenviar" : "Continuar"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </header>

      <button type="button" onClick={handleDismiss} aria-label="Fechar aviso de ativação" className="vzs-icon-btn !absolute right-2.5 top-2.5 !h-8 !w-8">
        <X className="h-4 w-4" />
      </button>

      <nav aria-label="Etapas da ativação" className="vzs-h-steps">
        {steps.map((s, i) => {
          const done = s.state === "done";
          return (
              <Link key={s.id} to={s.to} className="vzs-h-step">
                <span className="vzs-h-check" data-done={done || undefined} aria-hidden>
                  {done ? <Check className="h-3 w-3" strokeWidth={3} /> : i + 1}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium text-foreground">{s.label}<span className="sr-only">{done ? ", concluído" : ", pendente"}</span></span>
                  <span className="mt-0.5 block text-[12px] leading-snug text-muted-foreground">{s.desc}</span>
                </span>
              </Link>
          );
        })}
      </nav>
    </section>
  );
}

export default SellerOnboarding;
