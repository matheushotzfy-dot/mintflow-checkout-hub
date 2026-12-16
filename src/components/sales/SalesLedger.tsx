import { AlertTriangle, Search as SearchIcon } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import { deriveTransactionStatus, isApprovedTransaction } from "@/lib/utils";
import { txStatusMeta, whenLabel } from "@/components/seller-ui/txMeta";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { SalesStatusKey } from "@/lib/sales-status-filter";
import { VzvEmpty, VzvMethod, VzvPager, VzvPanel, VzvSearch, VzvSkeletonRows, VzvStatus, VzvTabs, methodName, shortId } from "@/components/vendas-ui";
import { SALES_STATUS_OPTIONS } from "./salesOptions";

type Tx = Tables<"transactions">;

export interface SalesLedgerProps {
  items: Tx[];
  products: Record<string, string>;
  hidden: boolean;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onOpen: (tx: Tx) => void;
  search: string;
  onSearch: (v: string) => void;
  status: SalesStatusKey;
  onStatus: (s: SalesStatusKey) => void;
  /** Produto escolhido no filtro ("" = todos). */
  productId: string;
  onProduct: (id: string) => void;
  productOptions: { id: string; name: string }[];
  page: number;
  pageSize: number;
  total: number;
  onPage: (p: number) => void;
  onCreateLink: () => void;
}

/** Valor do item "Todos os produtos" (o Select do Radix não aceita valor vazio). */
const ALL = "all";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/**
 * Transações do período: abas de situação, busca (cliente, e-mail ou começo do ID), produto e uma tabela densa
 * (valor, situação, cliente, forma, produto, ID e data). No celular cada venda vira uma linha de duas colunas.
 */
export function SalesLedger(p: SalesLedgerProps) {
  const filtering = p.status !== "all" || p.search.trim() !== "" || p.productId !== "";
  // Com um produto só não há o que filtrar. O produto escolhido continua aparecendo mesmo se a lista de produtos mudar.
  const hasProductFilter = p.productOptions.length > 1 || p.productId !== "";
  const clear = () => { p.onStatus("all"); p.onSearch(""); p.onProduct(""); };

  return (
    <VzvPanel label="Lista de vendas">
      <div className="vzv-panel-bar">
        <VzvTabs label="Filtrar por status" value={p.status} options={SALES_STATUS_OPTIONS} onChange={p.onStatus} />
      </div>
      <div className="vzv-toolbar">
        <VzvSearch label="Buscar vendas" value={p.search} onChange={p.onSearch} placeholder="Cliente, e-mail ou começo do ID" />
        {hasProductFilter && (
          <div className="w-full sm:w-[220px] sm:flex-none">
            <Select value={p.productId || ALL} onValueChange={(v) => p.onProduct(v === ALL ? "" : v)}>
              <SelectTrigger aria-label="Filtrar por produto" className="vzv-select w-full"><SelectValue /></SelectTrigger>
              <SelectContent collisionPadding={16} className="max-h-[320px]">
                <SelectItem value={ALL}>Todos os produtos</SelectItem>
                {p.productOptions.map((o) => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}
        {!p.error && p.total > 0 && (
          <span className="vzv-toolbar-count vzv-lg-only">{p.total.toLocaleString("pt-BR")} {p.total === 1 ? "transação" : "transações"}</span>
        )}
      </div>

      {p.error ? (
        <VzvEmpty
          tone="danger"
          icon={<AlertTriangle />}
          title="Não foi possível carregar as vendas"
          text="Verifique sua conexão e tente de novo. Seus dados continuam seguros."
          action={<button type="button" onClick={p.onRetry} className="vzv-btn vzv-btn--primary">Tentar novamente</button>}
        />
      ) : p.loading && p.items.length === 0 ? (
        <VzvSkeletonRows rows={8} height={44} />
      ) : p.items.length === 0 ? (
        filtering ? (
          <VzvEmpty
            icon={<SearchIcon />}
            title="Nenhuma venda encontrada"
            text="Troque o filtro, o produto, o período ou o termo da busca para ver outras vendas."
            action={<button type="button" onClick={clear} className="vzv-btn">Limpar filtros</button>}
          />
        ) : (
          <VzvEmpty
            title="Nenhuma venda neste período"
            text="Quando alguém pagar por um link ou checkout seu, a venda aparece aqui na hora."
            action={<button type="button" onClick={p.onCreateLink} className="vzv-btn vzv-btn--primary">Criar link de pagamento</button>}
          />
        )
      ) : (
        <div role="table" aria-label="Vendas" aria-busy={p.loading} className="vzv-tx" data-busy={p.loading || undefined}>
          <div role="row" className="vzv-tx-head">
            <span role="columnheader" className="is-num">Valor</span>
            <span role="columnheader">Situação</span>
            <span role="columnheader">Cliente</span>
            <span role="columnheader">Forma</span>
            <span role="columnheader" className="vzv-h-product">Produto</span>
            <span role="columnheader">ID</span>
            <span role="columnheader">Data</span>
          </div>
          <ul className="vzv-tx-list">
            {p.items.map((t) => {
              const st = deriveTransactionStatus(t);
              const ok = isApprovedTransaction(st);
              const meta = txStatusMeta(st);
              const product = t.product_id ? p.products[t.product_id] : undefined;
              const name = t.customer_name || t.customer_email || "Cliente";
              const when = whenLabel(t.created_at);
              const net = ok && t.net_amount != null ? Number(t.net_amount) : null;
              return (
                <li key={t.id} role="row">
                  <button type="button" onClick={() => p.onOpen(t)} className="vzv-row" aria-label={`Abrir a venda de ${name}`}>
                    <span role="cell" className="vzv-c vzv-amt">
                      <span className="vzv-amt-main" data-dim={!ok || undefined} data-strike={meta.tone === "alert" || st === "refunded" || undefined}>
                        {p.hidden ? "R$ ••••" : brl(Number(t.amount))}
                      </span>
                      <span className="vzv-amt-sub">
                        <span className="vzv-only-sm vzv-sm-only">{meta.label}</span>
                        {net !== null && <span className="vzv-lg-only">{p.hidden ? "líquido ••••" : `líquido ${brl(net)}`}</span>}
                      </span>
                    </span>
                    <span role="cell" className="vzv-c vzv-c-status"><VzvStatus label={meta.label} tone={meta.tone} /></span>
                    <span role="cell" className="vzv-c vzv-c-who">
                      <span className="vzv-who">
                        {name}
                      </span>
                      <span className="vzv-who-sub">
                        <span className="vzv-sm-only">{methodName(t.payment_method)}, {when}</span>
                        <span className="vzv-lg-only">{t.customer_email && t.customer_name ? t.customer_email : product ?? "Venda avulsa"}</span>
                        {t.is_simulated && <span className="vzv-tag vzv-sim" title="Venda de teste: não entra no saldo nem nos totais">Simulação</span>}
                      </span>
                    </span>
                    <span role="cell" className="vzv-c vzv-c-method"><VzvMethod method={t.payment_method} /></span>
                    <span role="cell" className="vzv-c vzv-c-product" title={product}>{product ?? "Venda avulsa"}</span>
                    <span role="cell" className="vzv-c vzv-c-id"><span className="vzv-id">{shortId(t.id)}</span></span>
                    <span role="cell" className="vzv-c vzv-c-date"><span className="vzv-date">{when}</span></span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {!p.error && <VzvPager page={p.page} pageSize={p.pageSize} total={p.total} onPage={p.onPage} loading={p.loading} />}
    </VzvPanel>
  );
}
