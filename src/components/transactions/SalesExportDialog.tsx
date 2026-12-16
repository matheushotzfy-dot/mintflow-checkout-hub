import { FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { VzvDialogFoot, VzvDialogHead } from "@/components/vendas-ui";
import { EXPORT_STATUS_OPTIONS, exportStatusId } from "./exportMeta";
import type { SalesExportFilters } from "@/lib/sales-export";

export function SalesExportDialog({ open, onOpenChange, rangeLabel, products, filters, onFilters, exporting, progress, error, onCsv, onXlsx }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Período já escolhido na tela, por extenso. */
  rangeLabel: string;
  products: { id: string; name: string }[];
  filters: SalesExportFilters;
  onFilters: (next: SalesExportFilters) => void;
  exporting: boolean;
  /** Quantas vendas já foram lidas do servidor. */
  progress: number;
  error: string | null;
  onCsv: () => void;
  onXlsx: () => void;
}) {
  const set = (patch: Partial<SalesExportFilters>) => onFilters({ ...filters, ...patch });

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!exporting) onOpenChange(o); }}>
      <DialogContent className="vzv-dlg">
        <VzvDialogHead title="Exportar vendas" sub={<>Período: {rangeLabel}. A planilha traz todas as vendas do período; filtre só se quiser menos linhas.</>} />
        <form className="flex min-h-0 flex-1 flex-col" noValidate onSubmit={(e) => { e.preventDefault(); onXlsx(); }}>
          <div className="vzv-dlg-body">
            <div className="vzv-form vzv-form--2">
              <div className="vzv-field is-wide">
                <label htmlFor="exp-search">Busca geral</label>
                <input id="exp-search" className="vzv-input" value={filters.search ?? ""} onChange={(e) => set({ search: e.target.value })} placeholder="ID, cliente, e-mail ou documento" autoComplete="off" disabled={exporting} />
                <span className="vzv-field-hint">Procura em todas as colunas da planilha.</span>
              </div>
              <div className="vzv-field">
                <label htmlFor="exp-status">Status</label>
                <Select value={exportStatusId(filters.statuses)} onValueChange={(id) => set({ statuses: [...(EXPORT_STATUS_OPTIONS.find((o) => o.id === id)?.statuses ?? [])] })} disabled={exporting}>
                  <SelectTrigger id="exp-status" className="vzv-select"><SelectValue /></SelectTrigger>
                  <SelectContent collisionPadding={16}>
                    {EXPORT_STATUS_OPTIONS.map((o) => <SelectItem key={o.id} value={o.id}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="vzv-field">
                <label htmlFor="exp-product">Produto</label>
                <Select value={filters.productId || "all"} onValueChange={(v) => set({ productId: v === "all" ? "" : v })} disabled={exporting}>
                  <SelectTrigger id="exp-product" className="vzv-select"><SelectValue /></SelectTrigger>
                  <SelectContent collisionPadding={16} className="max-h-72">
                    <SelectItem value="all">Todos os produtos</SelectItem>
                    {products.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="vzv-field">
                <label htmlFor="exp-name">Nome do cliente</label>
                <input id="exp-name" className="vzv-input" value={filters.customerName ?? ""} onChange={(e) => set({ customerName: e.target.value })} placeholder="Nome ou parte do nome" autoComplete="off" disabled={exporting} />
              </div>
              <div className="vzv-field">
                <label htmlFor="exp-email">E-mail do cliente</label>
                <input id="exp-email" type="text" inputMode="email" className="vzv-input" value={filters.customerEmail ?? ""} onChange={(e) => set({ customerEmail: e.target.value })} placeholder="cliente@email.com" autoComplete="off" disabled={exporting} />
              </div>
            </div>
          </div>

          {error && <p role="alert" className="vzv-dlg-err">{error}</p>}
          <VzvDialogFoot
            lead={exporting ? (
              <span role="status" className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none" />
                {progress > 0 ? `Lendo ${progress.toLocaleString("pt-BR")} vendas…` : "Buscando as vendas…"}
              </span>
            ) : <span className="vzv-mono text-[11.5px]">CSV separado por ponto e vírgula</span>}
          >
            <button type="button" className="vzv-btn vzv-btn--quiet" onClick={() => onOpenChange(false)} disabled={exporting}>Cancelar</button>
            <button type="button" className="vzv-btn" onClick={onCsv} disabled={exporting}><FileText />Baixar CSV</button>
            <button type="submit" className="vzv-btn vzv-btn--primary" disabled={exporting}><FileSpreadsheet />Baixar Excel</button>
          </VzvDialogFoot>
        </form>
      </DialogContent>
    </Dialog>
  );
}
