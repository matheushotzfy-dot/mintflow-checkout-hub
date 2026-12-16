import { useState, useMemo, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useExpenses, useMonthRevenue, useInvalidateAll } from "@/hooks/useQueryData";
import { Plus, Trash2, Target, BarChart3, Activity, Zap, Layers, Filter, Receipt } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { useConfirm } from "@/components/seller-ui/confirm";
import { FinEmpty, FinHead, FinPage, FinSearch, FinSeg } from "@/components/financeiro/vz";
import { formatCurrency } from "@/lib/utils";

const CATEGORIES = [
  { value: "anuncios", label: "Anúncios", color: "hsl(var(--destructive))", icon: Target },
  { value: "ferramentas", label: "Ferramentas", color: "hsl(var(--info))", icon: Layers },
  { value: "equipe", label: "Equipe", color: "hsl(var(--primary))", icon: Activity },
  { value: "infra", label: "Infraestrutura", color: "hsl(var(--warning))", icon: Zap },
  { value: "conteudo", label: "Conteúdo", color: "hsl(var(--success))", icon: BarChart3 },
  { value: "outros", label: "Outros", color: "hsl(var(--muted-foreground))", icon: Filter },
];

const fmt = formatCurrency;

type Expense = {
  id: string; user_id: string; category: string; description: string | null;
  amount: number; expense_date: string; created_at: string;
};

type SortKey = "date" | "amount";

export default function ControleGastos() {
  const { user } = useAuth();
  const { data: expensesData = [] } = useExpenses();
  const expenses = expensesData as Expense[];
  const invalidateAll = useInvalidateAll();
  const { ask, dialog: confirmDialog } = useConfirm();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({
    category: "anuncios",
    description: "",
    amount: "",
    expense_date: new Date().toISOString().split("T")[0],
  });
  const [filterCat, setFilterCat] = useState("all");
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [filterMonth, setFilterMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });

  // ─── Filtered ──────────────────────────────────────────────────
  const filtered = useMemo(() => {
    return expenses.filter((e) => {
      const matchCat = filterCat === "all" || e.category === filterCat;
      const matchMonth = e.expense_date.startsWith(filterMonth);
      const matchSearch = !search ||
        (e.description || "").toLowerCase().includes(search.toLowerCase());
      return matchCat && matchMonth && matchSearch;
    });
  }, [expenses, filterCat, filterMonth, search]);

  // ─── Metrics ───────────────────────────────────────────────────
  // Agregado no servidor: funciona com qualquer volume de vendas.
  const { data: monthAgg } = useMonthRevenue(filterMonth);
  const monthRevenue = monthAgg?.revenue ?? 0;
  const monthTxCount = monthAgg?.count ?? 0;
  const totalExpenses = filtered.reduce((a, e) => a + Number(e.amount), 0);
  const lucro = monthRevenue - totalExpenses;
  const margin = monthRevenue > 0 ? ((lucro / monthRevenue) * 100) : 0;
  const avgDaily = useMemo(() => {
    const days = new Set(filtered.map(e => e.expense_date)).size || 1;
    return totalExpenses / days;
  }, [filtered, totalExpenses]);

  // ─── By category (always show all categories for structure) ────
  const byCategory = useMemo(() => {
    const map: Record<string, { total: number; count: number }> = {};
    filtered.forEach((e) => {
      if (!map[e.category]) map[e.category] = { total: 0, count: 0 };
      map[e.category].total += Number(e.amount);
      map[e.category].count += 1;
    });
    return CATEGORIES.map((c) => {
      const entry = map[c.value] || { total: 0, count: 0 };
      return {
        ...c,
        total: entry.total,
        count: entry.count,
        pct: totalExpenses > 0 ? (entry.total / totalExpenses) * 100 : 0,
      };
    }).sort((a, b) => b.total - a.total);
  }, [filtered, totalExpenses]);

  // ─── Sorted list ───────────────────────────────────────────────
  const sortedList = useMemo(() => {
    const list = [...filtered];
    if (sortKey === "amount") list.sort((a, b) => Number(b.amount) - Number(a.amount));
    else list.sort((a, b) => b.expense_date.localeCompare(a.expense_date));
    return list;
  }, [filtered, sortKey]);

  // ─── CRUD ──────────────────────────────────────────────────────
  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const amount = parseFloat(form.amount);
    if (isNaN(amount) || amount <= 0) { toast.error("Valor inválido"); return; }
    const { error } = await supabase.from("expenses").insert({
      user_id: user.id, category: form.category, description: form.description || null,
      amount, expense_date: form.expense_date,
    });
    if (error) { toast.error("Erro ao registrar gasto"); return; }
    toast.success("Gasto registrado!");
    setDialogOpen(false);
    setForm({ category: "anuncios", description: "", amount: "", expense_date: new Date().toISOString().split("T")[0] });
    invalidateAll(["expenses"]);
  }, [user, form, invalidateAll]);

  const handleDelete = useCallback(async (id: string) => {
    if (!user) return;
    if (!(await ask({ title: "Excluir este gasto?", description: "Ele sai do seu controle de gastos e deixa de entrar nas contas do mês.", confirmLabel: "Excluir gasto" }))) return;
    const { error } = await supabase.from("expenses").delete().eq("id", id).eq("user_id", user.id);
    if (error) { toast.error("Erro ao remover gasto"); return; }
    toast.success("Gasto removido");
    invalidateAll(["expenses"]);
  }, [user, invalidateAll, ask]);

  const getCatInfo = (cat: string) => CATEGORIES.find((c) => c.value === cat) || CATEGORIES[5];

  const monthLabel = (() => {
    const [y, m] = filterMonth.split("-");
    return new Date(Number(y), Number(m) - 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  })();

  const resultTone = lucro >= 0 ? "hsl(var(--success))" : "hsl(var(--destructive))";
  const day = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });

  return (
    <FinPage>
      {confirmDialog}
      <FinHead
        crumb="Financeiro / Gastos"
        title="Controle de gastos"
        sub="Anote o que você gasta para tocar a operação e veja o resultado do mês contra o faturamento aprovado."
        actions={<button type="button" className="vzf-btn" data-tone="primary" onClick={() => setDialogOpen(true)}><Plus aria-hidden />Registrar gasto</button>}
      />

      <div className="vzf-toolbar" style={{ padding: 0 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <label className="vzf-field" style={{ width: 170 }}>
            <span className="vzf-sr">Mês</span>
            <input type="month" className="vzf-input" value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)} />
          </label>
          <label className="vzf-field" style={{ width: 190 }}>
            <span className="vzf-sr">Categoria</span>
            <select className="vzf-input" value={filterCat} onChange={(e) => setFilterCat(e.target.value)}>
              <option value="all">Todas as categorias</option>
              {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </label>
        </div>
        <span className="vzf-label" style={{ textTransform: "none", letterSpacing: 0, fontFamily: "inherit", fontSize: 13 }}>{monthLabel}</span>
      </div>

      <section className="vzf-panel vzf-band" aria-label="Resumo do mês">
        <div>
          <span className="vzf-label">Faturamento</span>
          <b>{fmt(monthRevenue)}</b>
          <small>{monthTxCount} {monthTxCount === 1 ? "venda aprovada" : "vendas aprovadas"}</small>
        </div>
        <div>
          <span className="vzf-label">Gastos</span>
          <b>{fmt(totalExpenses)}</b>
          <small>{filtered.length} {filtered.length === 1 ? "registro" : "registros"}, média de {fmt(avgDaily)} por dia com gasto</small>
        </div>
        <div>
          <span className="vzf-label">Resultado</span>
          <b style={{ color: resultTone }}>{fmt(lucro)}</b>
          <small>{lucro >= 0 ? "Faturamento menos gastos" : "Os gastos passaram do faturamento"}</small>
        </div>
        <div>
          <span className="vzf-label">Margem</span>
          <b>{monthRevenue > 0 ? `${margin.toFixed(1).replace(".", ",")}%` : "—"}</b>
          <small>{monthRevenue > 0 ? "Resultado sobre o faturamento" : "Sem faturamento no mês"}</small>
        </div>
      </section>

      <section className="vzf-panel" aria-label="Gastos por categoria">
        <div className="vzf-panel-head">
          <div>
            <h2 className="vzf-panel-title">Por categoria</h2>
            <p className="vzf-panel-note">Quanto cada tipo de gasto pesa no mês.</p>
          </div>
        </div>
        <div className="vzf-rule" />
        {totalExpenses === 0 ? (
          <FinEmpty icon={<BarChart3 />} title="Nenhum gasto neste mês" text="Registre o primeiro gasto para ver a divisão por categoria." />
        ) : (
          <ul className="vzf-cats">
            {byCategory.map((c) => (
              <li key={c.value} className="vzf-cat">
                <span className="vzf-cat-name"><i style={{ background: c.color }} aria-hidden /><span>{c.label}</span></span>
                <span className="vzf-cat-bar" aria-hidden><span style={{ width: `${c.pct}%`, background: c.color }} /></span>
                <span data-col="pct" className="vzf-num" style={{ textAlign: "right", color: "hsl(var(--muted-foreground))", fontSize: 12.5 }}>{c.pct.toFixed(0)}%</span>
                <span className="vzf-amt" style={{ textAlign: "right" }}>{fmt(c.total)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="vzf-panel" aria-label="Gastos registrados">
        <div className="vzf-panel-head">
          <div>
            <h2 className="vzf-panel-title">Gastos registrados</h2>
            <p className="vzf-panel-note">{sortedList.length} no filtro atual.</p>
          </div>
        </div>
        <div className="vzf-toolbar">
          <FinSeg<SortKey> label="Ordenar" value={sortKey} onChange={setSortKey} options={[{ value: "date", label: "Mais recentes" }, { value: "amount", label: "Maior valor" }]} />
          <FinSearch label="Buscar gasto" placeholder="Buscar na descrição" value={search} onChange={setSearch} />
        </div>
        {sortedList.length === 0 ? (
          <FinEmpty icon={<Receipt />} title="Nada por aqui" text="Nenhum gasto com esse filtro." action={<button type="button" className="vzf-btn" onClick={() => setDialogOpen(true)}><Plus aria-hidden />Registrar gasto</button>} />
        ) : (
          <table className="vzf-table">
            <thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th className="vzf-r">Valor</th><th aria-label="Ações" /></tr></thead>
            <tbody>
              {sortedList.map((exp) => {
                const cat = getCatInfo(exp.category);
                return (
                  <tr key={exp.id}>
                    <td data-col="when"><span className="vzf-num" style={{ color: "hsl(var(--muted-foreground))" }}>{day(exp.expense_date)}</span></td>
                    <td data-col="id"><span style={{ fontWeight: 550 }}>{exp.description || <span style={{ color: "hsl(var(--muted-foreground))", fontWeight: 400 }}>Sem descrição</span>}</span></td>
                    <td data-col="status"><span className="vzf-cat-name" style={{ justifyContent: "inherit" }}><i style={{ background: cat.color }} aria-hidden /><span>{cat.label}</span></span></td>
                    <td data-col="amount" className="vzf-r"><span className="vzf-amt">− {fmt(Number(exp.amount))}</span></td>
                    <td data-col="dest" className="vzf-r" style={{ width: 52 }}>
                      <button type="button" className="vzf-btn" data-tone="quiet" data-icon="" data-size="sm" aria-label="Excluir gasto" onClick={() => handleDelete(exp.id)}><Trash2 aria-hidden /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="vzf-dialog">
          <div className="vzf-dialog-head">
            <DialogTitle asChild><h2>Registrar gasto</h2></DialogTitle>
            <DialogDescription>Entra nas contas do mês da data escolhida.</DialogDescription>
          </div>
          <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="vzf-dialog-body">
              <div className="vzf-field">
                <span className="vzf-field-label">Categoria</span>
                <div className="vzf-catpick" role="radiogroup" aria-label="Categoria">
                  {CATEGORIES.map((c) => (
                    <button key={c.value} type="button" role="radio" aria-checked={form.category === c.value} className="vzf-type" onClick={() => setForm((f) => ({ ...f, category: c.value }))}>
                      <c.icon aria-hidden style={{ color: form.category === c.value ? undefined : c.color }} />{c.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="vzf-field">
                <label className="vzf-field-label" htmlFor="exp-desc">Descrição <em>opcional</em></label>
                <input id="exp-desc" className="vzf-input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Ex.: anúncios da campanha de dezembro" />
              </div>
              <div className="vzf-two">
                <div className="vzf-field">
                  <label className="vzf-field-label" htmlFor="exp-amount">Valor (R$)</label>
                  <input id="exp-amount" className="vzf-input vzf-num" type="number" step="0.01" min="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0,00" />
                </div>
                <div className="vzf-field">
                  <label className="vzf-field-label" htmlFor="exp-date">Data</label>
                  <input id="exp-date" className="vzf-input" type="date" required value={form.expense_date} onChange={(e) => setForm({ ...form, expense_date: e.target.value })} />
                </div>
              </div>
            </div>
            <div className="vzf-dialog-foot">
              <button type="button" className="vzf-btn" data-tone="quiet" onClick={() => setDialogOpen(false)}>Cancelar</button>
              <button type="submit" className="vzf-btn" data-tone="primary"><Plus aria-hidden />Registrar gasto</button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </FinPage>
  );
}
