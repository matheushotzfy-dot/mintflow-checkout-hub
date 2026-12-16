import { useEffect, useState, useMemo, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { usePlatformPauses } from "@/hooks/usePlatformPauses";
import { useProfile } from "@/hooks/useProfile";
import { usePrivacyMode } from "@/hooks/usePrivacyMode";
import { useWithdrawals, usePixKeys, useBankAccounts, useInvalidateAll } from "@/hooks/useQueryData";
import { ArrowDownToLine, ArrowUpRight, Building2, ClipboardPaste, Landmark, MapPin, PauseCircle, Zap } from "lucide-react";
import { toast } from "sonner";
import { differenceInCalendarDays, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import AutoWithdrawalSettings from "@/components/financeiro/AutoWithdrawalSettings";
import { friendlyError } from "@/lib/friendlyError";
import { displayPixKey } from "@/lib/financial-input";
import { getPixKeyMeta } from "@/components/financeiro/WithdrawDestinationPicker";
import { WithdrawFlow, type WithdrawPayload } from "@/components/financeiro/WithdrawFlow";
import { BigMoney, EyeToggle, FinEmpty, FinHead, FinNote, FinPage, FinPager, FinSearch, FinSeg, FinStatus, Skel, fmtBRL, shown, type FinTone } from "@/components/financeiro/vz";
import { SectionTabs } from "@/components/seller-ui/SectionTabs";

const DEFAULT_WITHDRAW_FEE = 5;
const PAGE_SIZE = 8;

type StatusKey = "approved" | "pending" | "rejected";
const STATUS: Record<StatusKey, { label: string; tone: FinTone }> = {
  approved: { label: "Concluído", tone: "ok" },
  pending: { label: "Pendente", tone: "wait" },
  rejected: { label: "Recusado", tone: "alert" },
};
// Qualquer status desconhecido é tratado como pendente, como sempre foi.
const statusKey = (s: string): StatusKey => (s in STATUS ? (s as StatusKey) : "pending");

/** `tabs`: a troca entre Pix e cripto, que o `SaquesHub` só entrega para conta com saque em cripto liberado. */
export default function Saques({ tabs }: { tabs?: ReactNode } = {}) {
  const { user } = useAuth();
  const { profile, loading: profileLoading } = useProfile();
  const { hidden, toggle: togglePrivacy } = usePrivacyMode();
  const navigate = useNavigate();
  const pauses = usePlatformPauses();
  const { data: withdrawals = [], isLoading: withdrawalsLoading, isError: withdrawalsError, refetch: refetchWithdrawals } = useWithdrawals();
  const { data: pixKeys = [] } = usePixKeys();
  const { data: bankAccounts = [] } = useBankAccounts();
  const [open, setOpen] = useState(false);
  const [availableBalance, setAvailableBalance] = useState<number>(0);
  const [balanceUnknown, setBalanceUnknown] = useState<boolean>(true);
  const [retainedAmount, setRetainedAmount] = useState<number>(0);
  const [retainedItems, setRetainedItems] = useState<{ amount: number; until: string | null }[]>([]);
  const [withdrawFee, setWithdrawFee] = useState<number>(DEFAULT_WITHDRAW_FEE);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusKey | "all">("all");
  const [page, setPage] = useState(1);
  const invalidateAll = useInvalidateAll();

  const hasAddress = !!profile?.zip_code && !!profile?.street
    && !!profile?.street_number && !!profile?.city && !!profile?.state;

  useEffect(() => {
    if (!user?.id) return;
    let ignore = false;
    const fetchBalance = async () => {
      setBalanceUnknown(true);
      const { data, error } = await supabase.rpc("get_ledger_balance", { _user_id: user.id });
      if (ignore) return;
      if (error) {
        toast.error("Não foi possível carregar seu saldo disponível. Tente novamente.");
      } else if (data !== null) {
        setAvailableBalance(Number(data));
        setBalanceUnknown(false);
      }

      const { data: tx, error: txError } = await supabase
        .from("transactions")
        .select("retained_amount, retained_until")
        .eq("user_id", user.id)
        .in("status", ["approved", "paid", "completed"])
        .eq("retention_released", false);
      if (ignore) return;
      if (txError) toast.error("Não foi possível carregar os valores retidos.");
      else if (tx) {
        setRetainedAmount(tx.reduce((acc, t) => acc + Number(t.retained_amount || 0), 0));
        setRetainedItems(tx.map((t) => ({ amount: Number(t.retained_amount || 0), until: t.retained_until })).filter((t) => t.amount > 0));
      }

      const { data: feeRows, error: feeError } = await supabase.rpc("get_platform_fees");
      if (ignore) return;
      if (feeError) {
        toast.error("Não foi possível carregar as taxas de saque.");
      } else {
        const feeRow = feeRows?.find((fee) => fee.name === "Taxa de Saque");
        if (feeRow?.value != null) setWithdrawFee(Number(feeRow.value));
      }

      // O banco cobra a taxa personalizada quando ela existe (enforce_withdrawal_fee). O resumo mostra a mesma.
      const { data: customFee } = await supabase.from("custom_user_fees").select("withdrawal_fee").eq("user_id", user.id).maybeSingle();
      if (ignore) return;
      if (customFee?.withdrawal_fee != null) setWithdrawFee(Number(customFee.withdrawal_fee));
    };
    fetchBalance();
    return () => { ignore = true; };
  }, [user?.id]);

  const counts = useMemo(() => {
    const c: Record<StatusKey | "all", number> = { all: withdrawals.length, approved: 0, pending: 0, rejected: 0 };
    for (const w of withdrawals) c[statusKey(w.status)] += 1;
    return c;
  }, [withdrawals]);

  const inReview = useMemo(
    () => withdrawals.filter((w) => statusKey(w.status) === "pending").reduce((acc, w) => acc + Number(w.amount || 0), 0),
    [withdrawals],
  );

  // Valores retidos agrupados pelo dia em que caem no saldo: até 3 datas e, se houver mais, uma linha que soma as demais.
  const releaseTiles = useMemo(() => {
    const groups = new Map<string, number>();
    let undated = 0;
    for (const item of retainedItems) {
      if (!item.until) { undated += item.amount; continue; }
      const key = format(new Date(item.until), "yyyy-MM-dd");
      groups.set(key, (groups.get(key) ?? 0) + item.amount);
    }
    const dated = Array.from(groups.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, amount]) => ({ key, date: new Date(`${key}T12:00:00`), amount }));
    type Tile = { key: string; day: string; month: string; title: string; note: string; amount: number; loose?: boolean };
    const tiles: Tile[] = [];
    const dateTile = (g: { key: string; date: Date; amount: number }): Tile => {
      const days = differenceInCalendarDays(g.date, new Date());
      return {
        key: g.key,
        day: format(g.date, "dd"),
        month: format(g.date, "MMM", { locale: ptBR }).replace(".", ""),
        title: format(g.date, "EEEE", { locale: ptBR }),
        note: days <= 0 ? "Hoje ou em breve" : days === 1 ? "Amanhã" : `Em ${days} dias`,
        amount: g.amount,
      };
    };
    // No máximo 3 linhas: se não couber tudo, as últimas datas viram uma linha só que soma o restante.
    const slots = undated > 0 ? 2 : 3;
    if (dated.length <= slots) {
      dated.forEach((g) => tiles.push(dateTile(g)));
    } else {
      dated.slice(0, slots - 1).forEach((g) => tiles.push(dateTile(g)));
      const rest = dated.slice(slots - 1);
      tiles.push({
        key: "rest", day: `+${rest.length}`, month: "datas", loose: true,
        title: `Mais ${rest.length} datas`,
        note: `Até ${format(rest[rest.length - 1].date, "d 'de' MMM", { locale: ptBR })}`,
        amount: rest.reduce((acc, g) => acc + g.amount, 0),
      });
    }
    if (undated > 0) tiles.push({ key: "undated", day: "—", month: "sem data", loose: true, title: "Sem data definida", note: "Ainda não agendada", amount: undated });
    return tiles;
  }, [retainedItems]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return withdrawals.filter((w) => {
      if (statusFilter !== "all" && statusKey(w.status) !== statusFilter) return false;
      return !q || w.id.toLowerCase().includes(q) || fmtBRL(Number(w.amount)).includes(q);
    });
  }, [withdrawals, search, statusFilter]);

  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleOpenChange = (next: boolean) => {
    if (next && pauses.withdrawals) {
      toast.error("Os saques estão pausados no momento. Tente de novo mais tarde.");
      return;
    }
    if (next && !hasAddress) {
      toast.error("Preencha seu endereço antes de solicitar saques");
      navigate("/perfil?focus=address");
      return;
    }
    setOpen(next);
  };

  const confirmWithdrawal = async (payload: WithdrawPayload, currentPassword: string): Promise<string | null> => {
    if (!user) return "Sessão expirada. Entre de novo.";
    if (!hasAddress) {
      toast.error("Endereço obrigatório para saques");
      navigate("/perfil?focus=address");
      setOpen(false);
      return "Endereço obrigatório para saques";
    }
    const { data, error } = await supabase.functions.invoke("sensitive-financial-action", {
      body: { action: "request_withdrawal", password: currentPassword, payload },
    });
    if (error || !data?.success) return data?.error || friendlyError(error);
    toast.success("Solicitação enviada!");
    setOpen(false);
    invalidateAll(["withdrawals"]);
    return null;
  };

  const requestWithdrawal = () => handleOpenChange(true);
  const keyById = useMemo(() => new Map(pixKeys.map((k) => [k.id, k])), [pixKeys]);
  const safeBalance = Math.max(availableBalance, 0);
  const mixTotal = safeBalance + retainedAmount + inReview;
  const mixGrow = (v: number) => (mixTotal > 0 ? Math.max(v / mixTotal, v > 0 ? 0.02 : 0) : 1);

  return (
    <FinPage>
      <SectionTabs section="money" />
      <FinHead
        crumb="Financeiro / Saques"
        title="Saldo e saques"
        sub="Quanto já é seu, o que ainda vai cair no saldo e cada saque que você pediu por Pix."
        actions={
          <>
            <EyeToggle hidden={hidden} onToggle={togglePrivacy} />
            <Link to="/financeiro/config" className="vzf-btn"><Landmark aria-hidden />Dados bancários</Link>
            <button type="button" className="vzf-btn" data-tone="primary" onClick={requestWithdrawal}><ArrowDownToLine aria-hidden />Solicitar saque</button>
          </>
        }
      />
      {tabs}
      {pauses.withdrawals && (
        <FinNote tone="warn" icon={<PauseCircle aria-hidden />} title="Os saques estão pausados no momento">
          Não dá para pedir novos saques agora. Seu saldo continua seguro e os pedidos que já estão na fila seguem o fluxo normal. Assim que a equipe liberar, o botão volta a funcionar.
        </FinNote>
      )}
      {!profileLoading && profile && !hasAddress && (
        <FinNote tone="warn" icon={<MapPin aria-hidden />} title="Falta o seu endereço para sacar" action={<Link to="/perfil?focus=address" className="vzf-btn" data-size="sm">Completar</Link>}>
          Preencha o endereço no perfil para liberar os saques.
        </FinNote>
      )}

      <WithdrawFlow
        open={open} onOpenChange={handleOpenChange}
        balance={availableBalance} balanceUnknown={balanceUnknown} fee={withdrawFee} hidden={hidden}
        pixKeys={pixKeys} onConfirm={confirmWithdrawal}
      />

      {/* Saldo: o número grande, a barra de composição e, ao lado, a agenda do que ainda vai cair. */}
      <section className="vzf-panel vzf-ledger" aria-label="Saldo">
        <div className="vzf-bal" role="group" aria-label="Disponível para saque">
          <div className="vzf-bal-top">
            <span className="vzf-label">Disponível para saque</span>
            <FinStatus tone="pix">Saque por Pix</FinStatus>
          </div>
          {balanceUnknown
            ? <span aria-label="Carregando saldo" style={{ display: "block", marginTop: 14 }}><Skel w={240} h={52} /></span>
            : <BigMoney value={safeBalance} hidden={hidden} className="vzf-bal-value" />}
          <p className="vzf-bal-meta">
            <span>{balanceUnknown ? "Buscando o seu saldo…" : <>Taxa por saque <b className="vzf-num">{fmtBRL(withdrawFee)}</b></>}</span>
            {!balanceUnknown && safeBalance > withdrawFee && <span>Você recebe até <b className="vzf-num">{shown(safeBalance - withdrawFee, hidden)}</b> num saque só</span>}
          </p>
          <div className="vzf-mix" aria-hidden data-empty={mixTotal === 0 ? "true" : undefined}>
            <span data-k="free" style={{ flexGrow: mixGrow(safeBalance) }} />
            {retainedAmount > 0 && <span data-k="held" style={{ flexGrow: mixGrow(retainedAmount) }} />}
            {inReview > 0 && <span data-k="review" style={{ flexGrow: mixGrow(inReview) }} />}
          </div>
          <dl className="vzf-keys">
            <div className="vzf-key"><dt><i data-k="free" aria-hidden />Disponível</dt><dd>{balanceUnknown ? "…" : shown(safeBalance, hidden)}</dd></div>
            <div className="vzf-key"><dt><i data-k="held" aria-hidden />A liberar</dt><dd>{shown(retainedAmount, hidden)}</dd></div>
            <div className="vzf-key"><dt><i data-k="review" aria-hidden />Em análise</dt><dd>{shown(inReview, hidden)}</dd></div>
          </dl>
        </div>

        <div className="vzf-sched" role="group" aria-label="A liberar">
          <div className="vzf-sched-head">
            <span className="vzf-label">A liberar</span>
            <span className="vzf-sched-total">{shown(retainedAmount, hidden)}</span>
          </div>
          {retainedAmount > 0 ? (
            <ol aria-label="Datas de liberação">
              {releaseTiles.map((t) => (
                <li key={t.key}>
                  <span className="vzf-day" data-free={t.loose ? "true" : undefined} aria-hidden><b>{t.day}</b><small>{t.month}</small></span>
                  <span className="vzf-sched-when"><b>{t.loose ? t.title : t.note}</b>{t.loose ? t.note : t.title}</span>
                  <span className="vzf-sched-amt">{shown(t.amount, hidden)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="vzf-sched-empty">Vendas aprovadas que ainda vão cair no saldo aparecem aqui, com o dia em que cada parte libera.</p>
          )}
        </div>
      </section>

      <div className="vzf-split">
        <section className="vzf-panel" aria-label="Histórico de saques">
          <div className="vzf-panel-head">
            <div>
              <h2 className="vzf-panel-title">Histórico de saques</h2>
              <p className="vzf-panel-note">Cada pedido com o destino, a situação e o valor líquido.</p>
            </div>
          </div>
          <div className="vzf-toolbar">
            <FinSeg
              label="Filtrar por status"
              value={statusFilter}
              onChange={(v) => { setStatusFilter(v); setPage(1); }}
              options={[
                { value: "all", label: "Todos", count: counts.all },
                { value: "approved", label: "Concluídos", count: counts.approved },
                { value: "pending", label: "Pendentes", count: counts.pending },
                { value: "rejected", label: "Recusados", count: counts.rejected },
              ]}
            />
            <FinSearch label="Buscar saque" placeholder="Buscar por ID ou valor" value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
          </div>

          {withdrawalsLoading ? (
            <div style={{ display: "grid", gap: 10, padding: "4px 20px 20px" }} aria-busy="true" aria-label="Carregando saques">
              {[0, 1, 2].map((i) => <Skel key={i} w="100%" h={44} />)}
            </div>
          ) : withdrawalsError ? (
            <FinEmpty title="Não deu para carregar o histórico" text="Confira sua conexão e tente de novo. Seus saques continuam seguros."
              action={<button type="button" onClick={() => refetchWithdrawals()} className="vzf-btn">Tentar de novo</button>} />
          ) : filtered.length === 0 ? (
            withdrawals.length === 0 ? (
              <FinEmpty icon={<ArrowDownToLine />} title="Nenhum saque ainda" text="Quando você pedir o primeiro saque, ele aparece aqui com o status e o valor líquido."
                action={<button type="button" onClick={requestWithdrawal} className="vzf-btn" data-tone="primary">Solicitar saque</button>} />
            ) : (
              <FinEmpty title="Nada com esse filtro" text="Tente outro status ou apague a busca."
                action={<button type="button" onClick={() => { setSearch(""); setStatusFilter("all"); setPage(1); }} className="vzf-btn">Limpar filtros</button>} />
            )
          ) : (
            <table className="vzf-table">
              <thead>
                <tr><th>Pedido</th><th>Data</th><th>Destino</th><th>Situação</th><th className="vzf-r">Valor</th><th className="vzf-r">Líquido</th></tr>
              </thead>
              <tbody>
                {pageItems.map((w) => {
                  const st = STATUS[statusKey(w.status)];
                  const key = w.pix_key_id ? keyById.get(w.pix_key_id) : undefined;
                  const dest = w.withdrawal_type === "pix_copy_paste"
                    ? { icon: ClipboardPaste, text: "Pix Copia e Cola" }
                    : key ? { icon: Zap, text: `${getPixKeyMeta(key.key_type).label} ${displayPixKey(key.key_value, key.key_type, (key as { key_value_masked?: string | null }).key_value_masked)}` }
                    : { icon: Zap, text: "Chave Pix" };
                  return (
                    <tr key={w.id}>
                      <td data-col="id">
                        <span className="vzf-id">#{w.id.slice(0, 8).toUpperCase()}</span>
                        {w.origin === "auto" && <span className="vzf-tag">Automático</span>}
                      </td>
                      <td data-col="when"><span className="vzf-num" style={{ color: "hsl(var(--muted-foreground))" }}>{format(new Date(w.created_at), "dd/MM/yyyy, HH:mm", { locale: ptBR })}</span></td>
                      <td data-col="dest">
                        <span className="vzf-dest"><dest.icon aria-hidden /><span>{dest.text}</span></span>
                        {st.tone === "alert" && w.rejection_reason && <p className="vzf-why">Motivo: {w.rejection_reason}</p>}
                      </td>
                      <td data-col="status"><FinStatus tone={st.tone}>{st.label}</FinStatus></td>
                      <td data-col="amount" className="vzf-r"><span className="vzf-amt">{shown(Number(w.amount), hidden)}</span></td>
                      <td data-col="net" className="vzf-r"><span className="vzf-amt" style={{ color: "hsl(var(--muted-foreground))", fontWeight: 500 }}>{shown(Number(w.net_amount), hidden)}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {!withdrawalsLoading && !withdrawalsError && <FinPager page={page} pageSize={PAGE_SIZE} total={filtered.length} onPage={setPage} />}
        </section>

        <aside className="vzf-side" aria-label="Destino e automação">
          <section className="vzf-panel">
            <div className="vzf-panel-head">
              <div>
                <h2 className="vzf-panel-title">Para onde vai</h2>
                <p className="vzf-panel-note">Chaves Pix que recebem os saques.</p>
              </div>
              <span className="vzf-count" title="Chaves cadastradas">{pixKeys.length}/3</span>
            </div>
            <div className="vzf-rule" />
            {pixKeys.length === 0 ? (
              <FinEmpty title="Nenhuma chave ainda" text="Cadastre a chave que vai receber seus saques."
                action={<Link to="/financeiro/config" className="vzf-btn">Cadastrar chave</Link>} />
            ) : (
              <ul className="vzf-rows">
                {pixKeys.map((pk) => {
                  const meta = getPixKeyMeta(pk.key_type);
                  const label = displayPixKey(pk.key_value, pk.key_type, (pk as { key_value_masked?: string | null }).key_value_masked);
                  return (
                    <li key={pk.id} className="vzf-row">
                      <span className="vzf-glyph" data-tone="pix" aria-hidden><meta.icon /></span>
                      <span className="vzf-row-main"><small>{meta.label}</small><b className="vzf-mono" title={label}>{label}</b></span>
                    </li>
                  );
                })}
                {bankAccounts.slice(0, 1).map((acc) => (
                  <li key={acc.id} className="vzf-row">
                    <span className="vzf-glyph" aria-hidden><Building2 /></span>
                    <span className="vzf-row-main">
                      <small>Conta guardada</small>
                      <b>{acc.bank_name}</b>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="vzf-foot"><Link to="/financeiro/config" className="vzf-link">Gerenciar dados bancários<ArrowUpRight aria-hidden /></Link></div>
          </section>
          <AutoWithdrawalSettings />
        </aside>
      </div>
    </FinPage>
  );
}
