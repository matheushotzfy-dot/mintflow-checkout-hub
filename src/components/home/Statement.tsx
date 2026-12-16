import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import type { Tables } from "@/integrations/supabase/types";
import { VetzPayLogo } from "@/components/VetzPayLogo";
import { cn, deriveTransactionStatus, isApprovedTransaction } from "@/lib/utils";
import { Money } from "./Money";
import { Avatar, MethodMark, StatusPill } from "@/components/seller-ui/tx";
import { isPixMethod, txStatusMeta, whenLabel } from "@/components/seller-ui/txMeta";

type Tx = Tables<"transactions">;
export interface StatementProps {
  items: Tx[];
  products: Record<string, string>;
  hidden: boolean;
  loading: boolean;
  onOpen: (tx: Tx) => void;
  onCreateLink: () => void;
}

/** Últimas transações: tabela limpa no computador (valores à direita) e duas linhas por venda no celular. */
export function Statement({ items, products, hidden, loading, onOpen, onCreateLink }: StatementProps) {
  return (
    <section className="vzs-h-panel overflow-hidden" aria-label="Transações recentes">
      <header className="vzs-h-head">
        <h2 className="vzs-h-h2">Transações recentes</h2>
        <Link to="/vendas" className="vzs-h-link">
          <span className="sm:hidden">Ver todas</span><span className="hidden sm:inline">Ver todas as vendas</span><ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </header>

      {loading ? (
        <div className="space-y-2.5 p-5">{Array.from({ length: 5 }, (_, i) => <div key={i} className="vp-skel h-10" />)}</div>
      ) : items.length === 0 ? (
        <div className="grid flex-1 place-items-center px-6 py-14 text-center">
          <span className="vzs-glyph"><VetzPayLogo size={22} plate={false} /></span>
          <p className="mt-4 text-[15px] font-semibold tracking-[-0.01em] text-foreground">Suas vendas aparecem aqui</p>
          <p className="mt-1 max-w-[360px] text-[13.5px] leading-relaxed text-muted-foreground">Crie um link de pagamento para receber o primeiro Pix ou cartão.</p>
          <button type="button" onClick={onCreateLink} className="vp-cta mt-5">Criar link de pagamento</button>
        </div>
      ) : (
        <div role="table" aria-label="Últimas transações">
          <div role="row" className="vzs-h-th">
            <span role="columnheader">Cliente</span>
            <span role="columnheader">Método</span>
            <span role="columnheader">Status</span>
            <span role="columnheader">Quando</span>
            <span role="columnheader" className="text-right">Valor</span>
          </div>
          <ul className="vzs-h-rows">
            {items.slice(0, 10).map((t) => {
              const st = deriveTransactionStatus(t);
              const ok = isApprovedTransaction(st);
              const meta = txStatusMeta(st);
              const product = t.product_id ? products[t.product_id] : undefined;
              const name = t.customer_name || product || "Cliente";
              const pix = isPixMethod(t.payment_method);
              return (
                <li key={t.id} role="row">
                  <button type="button" onClick={() => onOpen(t)} className="vzs-h-tx">
                    <span role="cell" className="flex min-w-0 items-center gap-3">
                      <Avatar name={name} ok={ok} size={30} />
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-[13.5px] font-medium text-foreground">{name}</span>
                          {t.is_simulated && <span className="vzs-soon shrink-0">simulação</span>}
                        </span>
                        <span className="block truncate text-[12px] text-muted-foreground lg:hidden">{meta.label}, {pix ? "Pix" : "Cartão"}</span>
                        {t.customer_name && product && <span className="hidden truncate text-[12px] text-muted-foreground lg:block">{product}</span>}
                      </span>
                    </span>

                    <span role="cell" className="hidden lg:flex"><MethodMark method={t.payment_method} /></span>
                    <span role="cell" className="hidden lg:flex"><StatusPill label={meta.label} tone={meta.tone} /></span>
                    <span role="cell" className="hidden text-[12.5px] text-muted-foreground lg:block">{whenLabel(t.created_at)}</span>

                    <span role="cell" className="text-right">
                      <Money value={Number(t.amount)} hidden={hidden} className={cn("block text-[13.5px] font-semibold", ok ? "text-foreground" : "text-muted-foreground")} centsClassName="opacity-70" />
                      <span className="block text-[11.5px] text-muted-foreground lg:hidden">{whenLabel(t.created_at)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
