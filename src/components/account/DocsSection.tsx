import { forwardRef, useState } from "react";
import { useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { toast } from "sonner";
import { Send } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { BASE_STEPS, CNPJ_STEP, type KycDocType } from "@/components/kyc/kycSteps";
import { prepareKycFile, submitKyc, uploadKycDoc } from "@/features/kyc/kycFiles";
import { Notice } from "@/components/seller-ui/studio";
import type { KycKey } from "./accountMeta";
import { DocSlot } from "./DocSlot";
import { Block, ErrorLine } from "./parts";
import { kycDocsKey, type KycDocsData } from "./useAccountData";
import { ConfirmDialog } from "@/components/seller-ui/confirm";

type Problems = Partial<Record<KycDocType, string | null>>;

/**
 * Documentos da verificação. Enviar a foto não manda a conta para análise: isso é um passo à parte,
 * só liberado com tudo enviado, para a equipe nunca receber uma verificação pela metade.
 */
export const DocsSection = forwardRef<HTMLElement, { kyc: KycKey; isCnpj: boolean; docs: UseQueryResult<KycDocsData>; editable: boolean }>(function DocsSection({ kyc, isCnpj, docs, editable }, ref) {
  const { user } = useAuth();
  const { refresh } = useProfile();
  const qc = useQueryClient();
  const steps = isCnpj ? [...BASE_STEPS, CNPJ_STEP] : BASE_STEPS;
  const [busy, setBusy] = useState<Partial<Record<KycDocType, boolean>>>({});
  const [problems, setProblems] = useState<Problems>({});
  const [confirm, setConfirm] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const sent = steps.filter((s) => docs.data?.docs[s.type]).length;
  const all = sent === steps.length;
  const mark = (t: KycDocType, v: boolean) => setBusy((b) => ({ ...b, [t]: v }));
  const fail = (t: KycDocType, m: string | null) => setProblems((p) => ({ ...p, [t]: m }));

  const upload = async (type: KycDocType, raw: File) => {
    if (!user?.id || busy[type]) return;
    mark(type, true); fail(type, null);
    try {
      // Confere e, se precisar, reduz/converte a foto antes de subir (HEIC, foto enorme, metadados da câmera).
      const prepared = await prepareKycFile(raw, type);
      if (!prepared.file) { fail(type, prepared.error); return; }
      const res = await uploadKycDoc(user.id, type, prepared.file);
      if (!res.ok) { fail(type, res.error); return; }
      await qc.invalidateQueries({ queryKey: kycDocsKey(user.id) });
    } catch {
      fail(type, "Não foi possível enviar. Confira a conexão e tente de novo.");
    } finally {
      mark(type, false);
    }
  };

  const submit = async () => {
    if (sending) return;
    setSending(true); setSendError(null);
    const res = await submitKyc();
    if (!res.ok) {
      setSending(false); setSendError(res.error); setConfirm(false);
      // A pasta pode ter mudado em outra aba: relê para a contagem bater com o servidor.
      if (user?.id) void qc.invalidateQueries({ queryKey: kycDocsKey(user.id) });
      return;
    }
    await refresh();
    setSending(false); setConfirm(false);
    toast.success("Documentos enviados para análise");
  };

  return (
    <Block
      ref={ref}
      id="account-docs"
      title="Documentos"
      subtitle={editable ? `Fotos nítidas, sem cortes e sem reflexo. JPG, PNG, WebP ou PDF (${isCnpj ? "CNH digital e cartão CNPJ" : "CNH digital"}), até 10 MB.` : kyc === "pending_review" ? "Estes são os documentos que a equipe está analisando." : "Documentos enviados."}
      aside={<span className="vzm-count vp-num">{sent} de {steps.length}</span>}
    >
      {docs.isError ? (
        <Notice tone="warn" title="Não conseguimos conferir seus documentos">
          <div className="flex flex-wrap items-center gap-3">
            <span>Sem essa leitura não dá para saber o que já foi enviado.</span>
            <button type="button" className="vp-ghost" onClick={() => void docs.refetch()}>Tentar de novo</button>
          </div>
        </Notice>
      ) : (
        <div className="vzm-docs">
          {docs.isLoading
            ? steps.map((s) => <div key={s.type} className="vzm-doc" aria-hidden><span className="vp-skel vzm-doc-media" /><span className="vp-skel block h-4 w-2/3" /></div>)
            : steps.map((s) => <DocSlot key={s.type} step={s} doc={docs.data?.docs[s.type]} editable={editable} busy={!!busy[s.type]} problem={problems[s.type] ?? null} onFile={(f) => void upload(s.type, f)} />)}
        </div>
      )}

      {editable && all && !docs.isError && (
        <div className="vzm-submit">
          <div className="min-w-0">
            <p className="vzm-row-title">Tudo enviado. Falta só enviar para análise.</p>
            <p className="vzm-row-sub">Confira se as fotos estão legíveis. Depois do envio, os documentos ficam travados até a análise terminar.</p>
          </div>
          <button type="button" className="vp-cta shrink-0" onClick={() => { setSendError(null); setConfirm(true); }}><Send className="h-4 w-4" aria-hidden />Enviar para análise</button>
        </div>
      )}
      {sendError && <ErrorLine>{sendError}</ErrorLine>}

      <ConfirmDialog
        open={confirm} onOpenChange={setConfirm} busy={sending} tone="default" icon={<Send className="h-5 w-5" />}
        title="Enviar para análise?" confirmLabel="Enviar para análise" cancelLabel="Revisar fotos"
        description={`Nossa equipe vai conferir os ${steps.length} documentos. Enquanto isso você não consegue trocar as fotos.`}
        onConfirm={submit}
      />
    </Block>
  );
});
