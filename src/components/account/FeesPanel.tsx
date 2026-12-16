import { Link } from "react-router-dom";
import { Barcode, CreditCard, Landmark, type LucideIcon } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { useFees } from "@/hooks/useQueryData";
import { PixLogoMark } from "@/components/icons/PixLogoMark";
import { StatusPill } from "@/components/seller-ui/tx";
import { Block } from "./parts";
import { useCardReleaseDays, useCustomFees } from "./useAccountData";
import { useMyReserve } from "@/features/admin-reserve/useMyReserve";
import { fmtDays, fmtPct, sellerHold, type ReserveMethod } from "@/features/admin-reserve/reserveModel";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (v: number) => `${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;

/**
 * Resumo das taxas desta conta. A conta completa (com prazos) fica em Taxas e prazos; aqui a regra é a mesma:
 * valor combinado com a conta ganha do padrão da plataforma.
 */
export function FeesPanel() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const platform = useFees();
  const custom = useCustomFees(user?.id);
  const cardDays = useCardReleaseDays(user?.id).data;
  const reserve = useMyReserve(user?.id).data;
  /** "Retém 5% por 14 dias", só quando há retenção de verdade para essa forma de pagamento. */
  const hold = (m: ReserveMethod) => { const h = reserve ? sellerHold(reserve, m) : null; return h?.active ? `Retém ${fmtPct(h.pct)} por ${fmtDays(h.days)}` : undefined; };

  const loading = platform.isLoading || custom.isLoading;
  const failed = platform.isError || custom.isError;
  const base = (name: string, def = 0) => { const f = platform.data?.find((x) => x.name === name); return f ? Number(f.value) : def; };
  const c = custom.data;

  const rows: { key: string; label: string; icon: LucideIcon; value: string | null; extra?: string; off?: boolean; release?: string; hold?: string }[] = [
    { key: "pix", label: "Pix", icon: PixLogoMark as unknown as LucideIcon, off: profile?.pix_enabled === false, release: "Cai na hora", hold: hold("pix"), value: pct(c?.pix_percentage ?? base("Taxa PIX")), extra: brl(c?.pix_fixed ?? base("Taxa Fixa PIX")) },
    { key: "card", label: "Cartão", icon: CreditCard, off: profile?.credit_card_enabled === false, release: cardDays ? `Cai em ${cardDays} ${cardDays === 1 ? "dia" : "dias"}` : undefined, hold: hold("card"), value: pct(c?.card_percentage ?? base("Taxa Cartão")), extra: brl(c?.card_fixed ?? base("Taxa Fixa Cartão")) },
    { key: "boleto", label: "Boleto", icon: Barcode, off: profile?.boleto_enabled === false, release: "Cai 1 dia depois de compensar", hold: hold("boleto"), value: pct(c?.boleto_percentage ?? base("Taxa Boleto Percentual")), extra: brl(c?.boleto_fixed ?? base("Taxa Fixa Boleto", base("Taxa Boleto"))) },
    { key: "withdraw", label: "Saque", icon: Landmark, release: "Cobrado a cada saque", value: brl(c?.withdrawal_fee ?? base("Taxa de Saque", 5)) },
  ];

  return (
    <Block
      id="account-fees"
      title="Suas taxas"
      subtitle="O que você paga em cada venda e em cada saque, e o que fica retido."
      aside={!loading && !failed ? <StatusPill tone={c ? "ok" : "idle"} label={c ? "Personalizadas" : "Padrão"} /> : undefined}
    >
      {failed ? (
        <div role="alert" className="vzm-inline-alert">
          <span>Não conseguimos carregar suas taxas.</span>
          <button type="button" className="vp-ghost" onClick={() => { void platform.refetch(); void custom.refetch(); }}>Tentar de novo</button>
        </div>
      ) : (
        <table className="vzm-rates">
          <caption className="sr-only">Taxas da sua conta</caption>
          <thead>
            <tr><th scope="col">Forma</th><th scope="col">Quando cai</th><th scope="col" className="vzm-num">Taxa</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} data-off={r.off ? "" : undefined}>
                <th scope="row"><span className="vzm-rate-name"><r.icon aria-hidden />{r.label}</span></th>
                <td>
                  {r.off ? <span className="vzm-quiet">Desativado na sua conta</span> : (
                    <>
                      {r.release && <span className="block">{r.release}</span>}
                      {r.hold && <span className="vzm-quiet block">{r.hold}</span>}
                    </>
                  )}
                </td>
                <td className="vzm-num">
                  {loading ? <span className="vp-skel ml-auto block h-4 w-24" /> : r.off ? "—" : (
                    <span className="vp-num">{r.value}{r.extra && <span className="vzm-quiet"> + {r.extra}</span>}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Link to="/financeiro/taxas" className="vzm-link mt-4 inline-block">Ver taxas, prazos e retenção</Link>
    </Block>
  );
}
