import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { useBankAccounts, usePixKeys } from "@/hooks/useQueryData";
import { StatusPill } from "@/components/seller-ui/tx";
import { hasAddress, payoutChecklist, type KycKey } from "./accountMeta";
import { Block } from "./parts";

/** O que ainda falta para conseguir sacar. Cada linha leva à tela onde se resolve. */
export function PayoutPanel({ kyc, address }: { kyc: KycKey; address: Parameters<typeof hasAddress>[0] }) {
  const pix = usePixKeys();
  const banks = useBankAccounts();
  const { items, ready } = payoutChecklist({ approved: kyc === "approved", kyc, hasAddress: hasAddress(address), pixCount: pix.data?.length ?? 0, bankCount: banks.data?.length ?? 0 });
  const missing = items.filter((i) => !i.optional && !i.done).length;

  return (
    <Block
      id="account-payout"
      title="Para sacar"
      subtitle={ready ? "Tudo certo. Você já pode pedir saques." : `Falta${missing === 1 ? "" : "m"} ${missing} ${missing === 1 ? "passo" : "passos"} para liberar os saques.`}
      aside={ready ? <StatusPill tone="ok" label="Pronto" /> : undefined}
    >
      <ul className="vzm-checklist">
        {items.map((i) => {
          const unknown = (i.key === "pix" && pix.isError) || (i.key === "bank" && banks.isError);
          return (
            <li key={i.key} data-done={i.done ? "" : undefined}>
              <span className="vzm-check-mark" aria-hidden>{i.done ? <Check strokeWidth={3} /> : null}</span>
              <div className="min-w-0 flex-1 basis-48">
                <p className="vzm-row-title">{i.label}{i.optional && <span className="vzm-quiet ml-2 text-[12px]">opcional</span>}<span className="sr-only">{i.done ? ", concluído" : ", pendente"}</span></p>
                <p className="vzm-row-sub">{unknown ? "Não conseguimos conferir agora." : i.text}</p>
              </div>
              {unknown ? (
                <button type="button" className="vp-ghost" onClick={() => { void pix.refetch(); void banks.refetch(); }}>Tentar de novo</button>
              ) : i.cta && (
                <Link to={i.to} className={cn(i.done ? "vzm-text-btn" : "vp-ghost")}>{i.cta}</Link>
              )}
            </li>
          );
        })}
      </ul>
      {ready && <div className="vzm-actions mt-4"><Link to="/financeiro/saques" className="vp-cta">Pedir um saque</Link></div>}
    </Block>
  );
}
