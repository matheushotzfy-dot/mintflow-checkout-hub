/**
 * Popup de verificação de conta (KYC): um documento por vez, com as mesmas regras da aba Identidade
 * (`features/kyc/kycFiles.ts`): prepara a foto, sobe com nome versionado, apaga a anterior e só envia para análise
 * com tudo enviado. Fechar ou "Fazer depois" adia por 3 dias, gravado na conta (nunca no navegador).
 * Não abre em Minha conta (a aba Identidade já é a tela completa disso).
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Clock, Lock, Send, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { useKycStatus } from "@/hooks/useKycStatus";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { DialogError } from "@/components/seller-ui/form";
import { KycGuide } from "./kyc/KycGuide";
import "@/styles/vz-conta.css";
import { BASE_STEPS, CNPJ_STEP, type KycDocType } from "./kyc/kycSteps";
import { DocSlot } from "./account/DocSlot";
import { useKycDocs } from "./account/useAccountData";
import { prepareKycFile, submitKyc, uploadKycDoc } from "@/features/kyc/kycFiles";

export function KycOnboardingPopup() {
  const { user } = useAuth();
  const { profile, refresh } = useProfile();
  const kyc = useKycStatus();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const isCnpj = profile?.document_type === "cnpj";
  const steps = useMemo(() => (isCnpj ? [...BASE_STEPS, CNPJ_STEP] : [...BASE_STEPS]), [isCnpj]);
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(0);
  const [busy, setBusy] = useState<KycDocType | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);

  const snoozedUntil = profile?.kyc_popup_snoozed_until ?? null;
  const docs = useKycDocs(user?.id, open);
  const sent = (t: KycDocType) => !!docs.data?.docs[t];
  const doneCount = steps.filter((s) => sent(s.type)).length;
  const allDone = doneCount === steps.length;
  const step = steps[Math.min(current, steps.length - 1)];

  useEffect(() => {
    if (!user?.id || !profile || !kyc.resolved) return undefined;
    // Só pede documentos de quem ainda precisa enviar (nova ou reprovada).
    if (kyc.state !== "pending" && kyc.state !== "rejected") { if (!finished) setOpen(false); return undefined; }
    if (pathname.startsWith("/perfil")) return undefined;
    if (snoozedUntil && new Date(snoozedUntil).getTime() > Date.now()) return undefined;
    const t = window.setTimeout(() => setOpen(true), 800);
    return () => window.clearTimeout(t);
  }, [user?.id, profile, kyc.state, kyc.resolved, snoozedUntil, pathname, finished]);

  // Ao abrir, começa pelo primeiro documento que falta.
  useEffect(() => {
    if (!open || !docs.data) return;
    const first = steps.findIndex((s) => !docs.data.docs[s.type]);
    if (first >= 0) setCurrent(first);
    // só na primeira leitura de cada abertura
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, docs.isSuccess]);

  const later = useCallback(async () => {
    setOpen(false);
    if (finished) return;
    const { error } = await supabase.rpc("snooze_my_kyc_popup");
    if (error) console.warn("[kyc] snooze failed", error.message);
    else void refresh();
  }, [finished, refresh]);

  const upload = useCallback(async (raw: File) => {
    if (!user?.id || busy) return;
    const type = step.type;
    setBusy(type); setProblem(null);
    try {
      const prepared = await prepareKycFile(raw, type);
      if (!prepared.file) { setProblem(prepared.error); return; }
      const res = await uploadKycDoc(user.id, type, prepared.file);
      if (!res.ok) { setProblem(res.error); return; }
      const fresh = (await docs.refetch()).data;
      const nextMissing = steps.findIndex((s) => s.type !== type && !fresh?.docs[s.type]);
      if (nextMissing >= 0) window.setTimeout(() => setCurrent(nextMissing), 350);
    } catch {
      setProblem("Não foi possível enviar. Confira a conexão e tente de novo.");
    } finally {
      setBusy(null);
    }
  }, [user?.id, busy, step, steps, docs]);

  const submit = useCallback(async () => {
    if (sending) return;
    setSending(true); setSendError(null);
    const res = await submitKyc();
    setSending(false);
    if (!res.ok) { setSendError(res.error); return; }
    setFinished(true);
    void refresh();
  }, [sending, refresh]);

  if (!step) return null;

  const subtitle = finished ? "Agora é com a nossa equipe." : "A verificação libera os saques. Leva uns 2 minutos.";

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v && !busy && !sending) void later(); }}>
      <DialogContent className="vzm-kv" aria-describedby={undefined} onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement | null)?.focus?.(); }} onInteractOutside={(e) => { if (busy || sending) e.preventDefault(); }}>
        {/* Topo: o que é, quanto falta e os documentos como abas */}
        <header className="vzm-kv-head">
          <div className="flex items-start gap-3 pr-10">
            <span aria-hidden className="vzm-kv-icon">{finished ? <CheckCircle2 /> : <ShieldCheck />}</span>
            <div className="min-w-0">
              <DialogTitle className="vzm-kv-title">{finished ? "Documentos enviados" : kyc.state === "rejected" ? "Envie os documentos de novo" : "Verifique sua conta"}</DialogTitle>
              <p className="vzm-kv-sub">{subtitle}</p>
            </div>
          </div>

          <div className="vzm-kv-progress">
            <span>{doneCount} de {steps.length} enviados</span>
            <div className="vzm-kv-bar" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={doneCount} aria-label="Documentos enviados">
              {steps.map((s) => <i key={s.type} data-on={sent(s.type) ? "" : undefined} />)}
            </div>
            {!finished && <span className="tabular-nums">Etapa {current + 1} de {steps.length}</span>}
          </div>

          <ol className="vzm-kv-steps">
            {steps.map((s, i) => (
              <li key={s.type}>
                <button
                  type="button"
                  disabled={finished}
                  onClick={() => { setProblem(null); setCurrent(i); }}
                  aria-current={!finished && i === current ? "step" : undefined}
                  data-done={sent(s.type) ? "" : undefined}
                  className="vzm-kv-step"
                >
                  <span className="vzm-kv-step-mark" aria-hidden>{sent(s.type) ? <CheckCircle2 /> : String(i + 1).padStart(2, "0")}</span>
                  <span className="min-w-0 text-left">
                    <span className="vzm-kv-step-name">{s.short}</span>
                    <span className="vzm-kv-step-state">{sent(s.type) ? "Enviado" : "Falta enviar"}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </header>

        <div className="vzm-kv-body">
          {finished ? (
            <div className="vzm-kv-done">
              <span aria-hidden className="vzm-kv-done-icon"><CheckCircle2 /></span>
              <p>
                A equipe vai conferir os {steps.length} documentos. Quando a análise terminar, você recebe um aviso no painel e a situação aparece em Minha conta, na aba Identidade.
              </p>
              <ul aria-label="Documentos enviados">
                {steps.map((s) => (
                  <li key={s.type}><CheckCircle2 aria-hidden />{s.short}</li>
                ))}
              </ul>
            </div>
          ) : (
            <>
              {kyc.state === "rejected" && profile?.kyc_rejection_reason && (
                <p className="vzm-kv-reject"><b>Motivo da reprovação: </b>{profile.kyc_rejection_reason}</p>
              )}
              {docs.isError ? (
                <p role="alert" className="text-[14px] text-destructive">Não conseguimos conferir o que já foi enviado. <button type="button" className="font-semibold underline" onClick={() => void docs.refetch()}>Tentar de novo</button></p>
              ) : (
                <div className="vzm-kv-stage" key={step.type}>
                  <DocSlot step={step} doc={docs.data?.docs[step.type]} editable={!docs.isLoading} busy={busy === step.type} problem={problem} onFile={(f) => void upload(f)} />
                  <KycGuide step={step} />
                </div>
              )}
              <p className="vzm-kv-private"><Lock aria-hidden />Seus documentos ficam em área privada. Só a equipe que faz a análise consegue abrir.</p>
            </>
          )}
        </div>

        {sendError && <div className="px-5"><DialogError>{sendError}</DialogError></div>}

        <div className="vzm-kv-foot">
          {!finished && (
            <button type="button" onClick={() => void later()} disabled={!!busy || sending} className="vzm-text-btn mr-auto">
              <Clock className="h-4 w-4" aria-hidden />Fazer depois
            </button>
          )}
          {finished ? (
            <>
              <button type="button" className="vp-ghost" onClick={() => { setOpen(false); navigate("/perfil?tab=identidade"); }}>Ver a verificação</button>
              <button type="button" className="vp-cta" onClick={() => setOpen(false)}>Fechar</button>
            </>
          ) : allDone ? (
            <button type="button" className="vp-cta" onClick={() => void submit()} disabled={sending || !!busy}>
              <Send className="h-4 w-4" aria-hidden />{sending ? "Enviando…" : "Enviar para análise"}
            </button>
          ) : (
            <>
              <button type="button" className="vp-ghost" onClick={() => { setProblem(null); setCurrent((c) => Math.max(0, c - 1)); }} disabled={current === 0 || !!busy} aria-label="Documento anterior"><ArrowLeft className="h-4 w-4" aria-hidden /></button>
              <button type="button" className="vp-cta" onClick={() => { setProblem(null); setCurrent((c) => Math.min(steps.length - 1, c + 1)); }} disabled={current >= steps.length - 1 || !!busy}>
                Próximo documento
              </button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
