/**
 * Disputas do seller: MED Pix, chargeback e reembolso contestado abertos pela plataforma sobre vendas dele.
 * O valor da venda fica congelado enquanto a análise corre; aqui o seller vê o motivo, o prazo e manda a defesa
 * (`seller_respond_dispute`). Quem decide é a plataforma. Antes desta tela o seller só recebia o aviso e não tinha
 * onde responder.
 */
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Clock, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Seo } from "@/components/Seo";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { SectionTabs } from "@/components/seller-ui/SectionTabs";
import { VzvDialogFoot, VzvDialogHead, VzvEmpty, VzvFigures, VzvHead, VzvPanel, VzvSkeletonRows, VzvStatus, VzvTabs, shortId } from "@/components/vendas-ui";
import type { TxTone } from "@/components/seller-ui/txMeta";
import { cn } from "@/lib/utils";
import {
  MAX_RESPONSE, canRespond, isOpen, checkResponse, deadlineText, filterDisputes, parseDisputes, respondError, statusInfo, summarize, typeLabel,
  type DisputeFilter, type SellerDispute, type Tone,
} from "@/features/seller-disputes/disputesModel";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "—");
const TONE: Record<Tone, TxTone> = { warning: "wait", info: "info", success: "ok", danger: "alert", neutral: "idle" };

export default function Disputas() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<DisputeFilter>("open");
  const [target, setTarget] = useState<SellerDispute | null>(null);

  const q = useQuery({
    queryKey: ["disputes", "page", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase.from("disputes_seller").select("*").eq("seller_user_id", user!.id).order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return parseDisputes(data);
    },
  });
  const list = useMemo(() => q.data ?? [], [q.data]);
  const sum = useMemo(() => summarize(list), [list]);
  const shown = useMemo(() => filterDisputes(list, filter), [list, filter]);

  return (
    <div className="vzv-page vp-fade">
      <Seo title="Disputas | CoinPag" description="Contestações das suas vendas e a sua defesa." path="/vendas/disputas" noindex />
      <SectionTabs section="sales" />
      <VzvHead
        trail="Vendas / Disputas"
        title="Disputas"
        sub="MED Pix, chargeback e reembolso contestado. Enquanto a análise corre, o valor da venda fica congelado; aqui você vê o motivo, o prazo e manda a sua defesa."
      />

      {q.isError ? (
        <VzvPanel>
          <VzvEmpty tone="danger" icon={<AlertCircle />} title="Não foi possível carregar as disputas" text="Confira sua conexão e tente de novo."
            action={<button type="button" className="vzv-btn" onClick={() => void q.refetch()}>Tentar de novo</button>} />
        </VzvPanel>
      ) : (
        <>
          <VzvFigures
            label="Resumo das disputas"
            items={[
              { label: "Em aberto", lead: true, loading: q.isLoading, value: String(sum.open), note: sum.waiting > 0 ? `${sum.waiting} ${sum.waiting === 1 ? "espera a sua defesa" : "esperam a sua defesa"}` : sum.open > 0 ? "Todas já com defesa enviada" : "Nenhuma contestação aberta" },
              { label: "Valor congelado", loading: q.isLoading, value: brl(sum.held), note: sum.open > 0 ? "Até a decisão" : "Nada congelado" },
              { label: "Próximo prazo", loading: q.isLoading, value: sum.nextDeadline ? day(sum.nextDeadline) : "—", note: sum.nextDeadline ? "Para mandar a defesa" : "Sem defesa pendente" },
              { label: "Encerradas", loading: q.isLoading, value: String(sum.won + sum.lost), note: sum.won + sum.lost === 0 ? "Nenhuma até agora" : `${sum.won} a seu favor, ${sum.lost} a favor do cliente` },
            ]}
          />

          <VzvPanel label="Disputas">
            <div className="vzv-panel-bar">
              <VzvTabs<DisputeFilter>
                label="Filtrar disputas por situação" value={filter} onChange={setFilter}
                options={[
                  { value: "open", label: "Em aberto", count: sum.open },
                  { value: "won", label: "A seu favor", count: sum.won },
                  { value: "lost", label: "A favor do cliente", count: sum.lost },
                  { value: "all", label: "Todas", count: list.length },
                ]}
              />
            </div>
            {q.isLoading ? (
              <VzvSkeletonRows rows={3} height={72} />
            ) : shown.length === 0 ? (
              <VzvEmpty icon={<ShieldCheck />}
                title={list.length === 0 ? "Nenhuma disputa até agora" : "Nada nesta lista"}
                text={list.length === 0 ? "Se um comprador contestar uma venda, ela aparece aqui com o prazo para você responder." : "Troque o filtro para ver as outras disputas."} />
            ) : (
              <ul className="vzv-cases">
                {shown.map((d) => {
                  const st = statusInfo(d); const left = deadlineText(d); const answer = canRespond(d);
                  return (
                    <li key={d.id} className="vzv-case">
                      <div className="vzv-case-body">
                        <div className="vzv-case-rail">
                          <span className="vzv-case-type">{typeLabel(d.type)}</span>
                          <VzvStatus label={st.label} tone={TONE[st.tone]} />
                        </div>
                        <p className="vzv-case-line" style={{ marginTop: 8 }}>
                          <span>Aberta em <b>{day(d.createdAt)}</b></span>
                          {d.buyer && <span>Comprador <b>{d.buyer}</b></span>}
                          {d.transactionId && <span>Venda <b className="vzv-mono">{shortId(d.transactionId)}</b></span>}
                          {d.deadline && isOpen(d) && <span>Prazo <b>{day(d.deadline)}</b></span>}
                          {d.resolvedAt && <span>Encerrada em <b>{day(d.resolvedAt)}</b></span>}
                        </p>
                        {d.reason && <p className="vzv-case-text"><span>Motivo informado</span>{d.reason}</p>}
                        {d.response && <p className="vzv-case-text vzv-case-text--reply"><span>Sua defesa, {day(d.respondedAt)}</span>{d.response}</p>}
                      </div>
                      <div className="vzv-case-side">
                        <div className="flex flex-col items-start gap-1.5 lg:items-end">
                          <span className="vzv-case-amt">{brl(d.amount)}</span>
                          {left && <span className="vzv-clock"><Clock />{left.charAt(0).toUpperCase()}{left.slice(1)}</span>}
                        </div>
                        {answer && (
                          <button type="button" className={d.response ? "vzv-btn" : "vzv-btn vzv-btn--primary"} onClick={() => setTarget(d)}>
                            {d.response ? "Trocar a defesa" : "Responder"}
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </VzvPanel>
        </>
      )}

      <RespondDialog dispute={target} onClose={() => setTarget(null)} onSent={() => { void qc.invalidateQueries({ queryKey: ["disputes"] }); }} />
    </div>
  );
}

function RespondDialog({ dispute, onClose, onSent }: { dispute: SellerDispute | null; onClose: () => void; onSent: () => void }) {
  const [last, setLast] = useState<SellerDispute | null>(dispute);
  const [text, setText] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  if (dispute && dispute !== last) { setLast(dispute); setText(dispute.response ?? ""); setTouched(false); setFailure(null); }
  const d = dispute ?? last;
  const problem = checkResponse(text);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!d || problem || busy) return;
    setBusy(true); setFailure(null);
    const { error } = await supabase.rpc("seller_respond_dispute", { _dispute_id: d.id, _response: text.trim() });
    setBusy(false);
    if (error) { setFailure(respondError(error)); return; }
    toast.success("Defesa enviada. A equipe analisa e você recebe um aviso com a decisão.");
    onSent(); onClose();
  };

  return (
    <Dialog open={!!dispute} onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent className="vzv-dlg" style={{ maxWidth: 600 }}>
        <VzvDialogHead title={d?.response ? "Trocar a defesa" : "Responder disputa"}
          sub={d ? `${typeLabel(d.type)} de ${brl(d.amount)}${d.deadline ? `, prazo até ${day(d.deadline)}` : ""}` : ""} />
        <form onSubmit={(e) => { void submit(e); }} className="flex min-h-0 flex-1 flex-col" noValidate>
          <div className="vzv-dlg-body">
            {d?.reason && <p className="vzv-quote"><span>Motivo informado</span>{d.reason}</p>}
            <div className="vzv-field">
              <label htmlFor="dispute-response">Sua defesa</label>
              <textarea id="dispute-response" rows={8} maxLength={MAX_RESPONSE} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => setTouched(true)}
                aria-invalid={touched && !!problem} aria-describedby="dispute-response-help"
                placeholder="Conte o que foi vendido, quando e como o comprador recebeu (acesso liberado, entrega, conversa com ele)."
                className="vzv-input min-h-[180px]" />
              <p id="dispute-response-help" className={cn("flex justify-between gap-3 text-[12px]", touched && problem ? "font-medium text-destructive" : "text-muted-foreground")}>
                <span>{touched && problem ? problem : "Para comprovantes, cole os links no texto ou envie os arquivos por um chamado no Suporte."}</span>
                <span className="vzv-mono shrink-0 tabular-nums">{text.trim().length}/{MAX_RESPONSE}</span>
              </p>
            </div>
            <p className="text-[12.5px] leading-relaxed text-muted-foreground">Você pode trocar a defesa enquanto a disputa estiver aberta e dentro do prazo. A decisão é da equipe da plataforma.</p>
          </div>
          {failure && <p role="alert" className="vzv-dlg-err">{failure}</p>}
          <VzvDialogFoot>
            <button type="button" className="vzv-btn vzv-btn--quiet" onClick={onClose} disabled={busy}>Cancelar</button>
            <button type="submit" className="vzv-btn vzv-btn--primary" disabled={busy}>
              {busy ? <><Loader2 className="animate-spin motion-reduce:animate-none" />Enviando…</> : "Enviar defesa"}
            </button>
          </VzvDialogFoot>
        </form>
      </DialogContent>
    </Dialog>
  );
}
