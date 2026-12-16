import { useEffect, useState } from "react";
import { useMyReserve } from "@/features/admin-reserve/useMyReserve";
import { fmtDays, fmtPct, sellerHold, type ReserveMethod } from "@/features/admin-reserve/reserveModel";
import { Link } from "react-router-dom";
import { Barcode, CreditCard, Info, Landmark, type LucideIcon } from "lucide-react";
import { useFees } from "@/hooks/useQueryData";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { PixLogoMark } from "@/components/icons/PixLogoMark";
import { FinHead, FinNote, FinPage, FinStatus, Skel } from "@/components/financeiro/vz";
import { SectionTabs } from "@/components/seller-ui/SectionTabs";

const fmt = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
const pctParts = (v: number) => {
  const [int, dec] = v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).split(",");
  return { int, dec };
};

type CustomFees = {
  pix_percentage: number | null;
  pix_fixed: number | null;
  card_percentage: number | null;
  card_fixed: number | null;
  boleto_percentage: number | null;
  boleto_fixed: number | null;
  transaction_percentage: number | null;
  transaction_fixed: number | null;
  withdrawal_fee: number | null;
};

type Column = {
  key: string;
  label: string;
  icon: LucideIcon;
  sub: string;
  /** Percentual por venda. Ausente na coluna de saque, que cobra um valor fixo. */
  percent?: number;
  fixed: number;
  /** Quando o dinheiro fica disponível. */
  release?: { value: string | null; note: string };
  /** Forma de pagamento na regra de retenção de saldo. */
  hold?: ReserveMethod;
};

export default function Taxas() {
  const { user } = useAuth();
  const { data: fees = [], isLoading: feesLoading, isError: feesError } = useFees();
  const [custom, setCustom] = useState<CustomFees | null>(null);
  const [customLoading, setCustomLoading] = useState(true);
  const [customError, setCustomError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  // undefined = carregando, null = não deu para ler
  const reserve = useMyReserve(user?.id);
  const [cardDays, setCardDays] = useState<number | null | undefined>(undefined);

  useEffect(() => {
    if (!user?.id) return;
    let ignore = false;
    setCustomError(false);
    setCustomLoading(true);
    supabase
      .from("custom_user_fees")
      .select("pix_percentage, pix_fixed, card_percentage, card_fixed, boleto_percentage, boleto_fixed, transaction_percentage, transaction_fixed, withdrawal_fee")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (ignore) return;
        setCustomLoading(false);
        if (error) { setCustomError(true); return; }
        setCustom(data ?? null);
      });
    return () => { ignore = true; };
  }, [user?.id, reloadKey]);

  // Prazo do cartão: o que vale para a sua conta (ajuste individual, senão o da plataforma).
  useEffect(() => {
    if (!user?.id) return;
    let ignore = false;
    supabase.rpc("get_my_card_release_days" as never).then(({ data, error }) => {
      if (ignore) return;
      setCardDays(!error && typeof data === "number" ? data : null);
    });
    return () => { ignore = true; };
  }, [user?.id]);

  const platformFee = (exactName: string, def = 0) => {
    const f = fees.find((f) => f.name === exactName);
    return f ? Number(f.value) : def;
  };

  const pixPct    = custom?.pix_percentage    ?? platformFee("Taxa PIX", 0);
  const pixFix    = custom?.pix_fixed         ?? platformFee("Taxa Fixa PIX", 0);
  const cardPct   = custom?.card_percentage   ?? platformFee("Taxa Cartão", 0);
  const cardFix   = custom?.card_fixed        ?? platformFee("Taxa Fixa Cartão", 0);
  const boletoPct = custom?.boleto_percentage ?? platformFee("Taxa Boleto Percentual", 0);
  const boletoFix = custom?.boleto_fixed      ?? platformFee("Taxa Fixa Boleto", platformFee("Taxa Boleto", 0));
  const withdrawFee = custom?.withdrawal_fee  ?? platformFee("Taxa de Saque", 5);

  const columns: Column[] = [
    { key: "pix", label: "Pix", icon: PixLogoMark as unknown as LucideIcon, sub: "Receba na hora", percent: pixPct, fixed: pixFix, release: { value: "Na hora", note: "Assim que for aprovado" }, hold: "pix" },
    {
      key: "card", label: "Cartão", icon: CreditCard, sub: "Até 12x parcelado", percent: cardPct, fixed: cardFix,
      release: { value: cardDays ? `D+${cardDays}` : null, note: cardDays === null ? "Não foi possível carregar o prazo" : "Contado a partir da venda" }, hold: "card",
    },
    { key: "boleto", label: "Boleto", icon: Barcode, sub: "Compensação em 24h", percent: boletoPct, fixed: boletoFix, release: { value: "D+1", note: "Depois da compensação" }, hold: "boleto" },
    { key: "withdraw", label: "Saque", icon: Landmark, sub: "Transferência via Pix", fixed: withdrawFee },
  ];

  const loading = feesLoading || customLoading;
  const personalized = Boolean(custom);
  const sellColumns = columns.filter((c) => c.percent !== undefined);
  const payout = columns.find((c) => c.key === "withdraw")!;

  const holdCell = (c: Column) => {
    if (!c.hold) return null;
    const h = reserve.data ? sellerHold(reserve.data, c.hold) : null;
    if (reserve.isLoading) return <Skel w={110} h={20} />;
    if (!h) return <p className="vzf-rate-sub">Não foi possível carregar a retenção.</p>;
    if (h.active) {
      return (
        <>
          <p className="vzf-rate-val">{fmtPct(h.pct)} <span style={{ fontWeight: 500, color: "hsl(var(--muted-foreground))" }}>por {fmtDays(h.days)}</span></p>
          <p className="vzf-rate-sub">Essa parte de cada venda cai no saldo depois do prazo</p>
        </>
      );
    }
    return (
      <>
        <p className="vzf-rate-val">Sem retenção</p>
        <p className="vzf-rate-sub">Nada fica guardado além do prazo ao lado</p>
      </>
    );
  };

  return (
    <FinPage>
      <SectionTabs section="money" />
      <FinHead
        crumb="Financeiro / Taxas"
        title="Taxas e prazos"
        sub="O que você paga em cada venda, quando o dinheiro fica disponível, quanto fica retido e quanto custa sacar."
        actions={!loading && !customError && !feesError && <FinStatus tone={personalized ? "brand" : "idle"}>{personalized ? "Taxas personalizadas" : "Taxas padrão da plataforma"}</FinStatus>}
      />

      {(customError || feesError) && (
        <FinNote tone="error" title={customError ? "Não conseguimos carregar suas taxas personalizadas." : "Não conseguimos carregar as taxas da plataforma."}
          action={customError ? <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="vzf-btn" data-size="sm">Tentar de novo</button> : undefined}>
          {customError ? "Os valores abaixo podem não ser os seus." : "Os valores abaixo podem estar incompletos."}
        </FinNote>
      )}

      <section className="vzf-panel" aria-label="Tabela de taxas">
        <div className="vzf-panel-head">
          <div>
            <h2 className="vzf-panel-title">Por venda</h2>
            <p className="vzf-panel-note">Percentual sobre o valor da venda mais a taxa fixa.</p>
          </div>
        </div>
        <table className="vzf-rate-table">
          <thead>
            <tr><th>Forma de pagamento</th><th>Taxa por venda</th><th>Dinheiro disponível</th><th>Retenção</th></tr>
          </thead>
          <tbody>
            {sellColumns.map((c) => {
              const p = pctParts(c.percent ?? 0);
              return (
                <tr key={c.key}>
                  <td data-col="method">
                    <div className="vzf-method">
                      <span className="vzf-glyph" data-tone={c.key === "pix" ? "pix" : undefined} aria-hidden><c.icon /></span>
                      <span><b>{c.label}</b><small>{c.sub}</small></span>
                    </div>
                  </td>
                  <td data-col="fee" data-label="Taxa por venda">
                    {loading ? <Skel w={130} h={28} /> : (
                      <>
                        <p className="vzf-rate">{p.int}<em>,{p.dec}%</em></p>
                        <p className="vzf-rate-sub">+ {fmt(c.fixed)} por venda</p>
                      </>
                    )}
                  </td>
                  <td data-col="release" data-label="Disponível">
                    {c.release && (c.release.value === null && cardDays === undefined ? <Skel w={60} h={20} /> : (
                      <>
                        <p className="vzf-rate-val"><span className={c.release.value?.startsWith("D+") ? "vzf-mono" : undefined}>{c.release.value ?? "—"}</span></p>
                        <p className="vzf-rate-sub">{c.release.note}</p>
                      </>
                    ))}
                  </td>
                  <td data-col="hold" data-label="Retenção">{holdCell(c)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="vzf-panel" aria-label="Saque">
        <div className="vzf-payout">
          <div className="vzf-method">
            <span className="vzf-glyph" data-tone="brand" aria-hidden><payout.icon /></span>
            <span><b>Saque</b><small>{payout.sub}. Valor fixo, descontado de cada saque.</small></span>
          </div>
          {loading ? <Skel w={120} h={28} /> : <p className="vzf-rate" aria-label={`${fmt(payout.fixed)} por saque`}>{fmt(payout.fixed)}<em> por saque</em></p>}
        </div>
      </section>

      <FinNote icon={<Info aria-hidden />} title="Como o custo é calculado">
        Em cada venda você paga o percentual mais a taxa fixa. Vendendo acima de R$ 100.000 por mês, <Link to="/suporte" className="vzf-link">fale com o suporte</Link> para pedir uma proposta personalizada.
      </FinNote>
    </FinPage>
  );
}
