import { FlaskConical, ListChecks, MoreHorizontal, Pause, Pencil, Play, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SellerMenuItem, sellerMenuContent } from "@/components/seller-ui/menu";
import { cn } from "@/lib/utils";
import { AppLogo } from "./AppCard";
import { Badge, toneOf } from "./vzi";
import { appById, connectionEvents, type AppConnection } from "./appCatalog";
import { ago } from "./intMeta";
import { DELIVERY_META, deliveryKind, type DeliveryRow } from "./webhookMeta";

export interface ConnectionHealth { last: DeliveryRow | null; failed: number }

export interface ConnectionsListProps {
  rows: AppConnection[];
  productName: (id: string | null) => string;
  health: Map<string, ConnectionHealth>;
  busyId: string | null;
  onTest: (c: AppConnection) => void;
  onEdit: (c: AppConnection) => void;
  onToggle: (c: AppConnection) => void;
  onActivity: (c: AppConnection) => void;
  onDelete: (c: AppConnection) => void;
}

export function ConnectionsList(p: ConnectionsListProps) {
  return (
    <section className="vzi-panel" aria-label="Conexões">
      <div className="vzi-thead vzi-conn-cols" aria-hidden>
        <span>App</span><span>Produto</span><span>Eventos</span><span>Último envio</span><span />
      </div>
      <ul aria-label="Conexões com apps">
        {p.rows.map((c) => {
          const app = appById(c.app_name);
          if (!app) return null;
          const h = p.health.get(c.id);
          const last = h?.last ?? null;
          const kind = last ? deliveryKind(last) : null;
          return (
            <li key={c.id} className={cn("vzi-row", p.busyId === c.id && "opacity-60")}>
              <div className={cn("vzi-conn-grid", !c.is_active && "vzi-quiet")}>
                <span className="flex min-w-0 items-center gap-3">
                  <AppLogo app={app} />
                  <span className="min-w-0">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-[14px] font-semibold text-foreground">{app.name}</span>
                      {!c.is_active && <Badge tone="idle">Pausada</Badge>}
                    </span>
                    <span className="vzi-mono block truncate text-[11.5px] text-muted-foreground">{c.api_key_masked ? `chave ${c.api_key_masked}` : app.category}</span>
                  </span>
                </span>
                <span className="col-start-2 row-start-1 flex items-center gap-1.5 justify-self-end lg:col-start-5">
                  <button type="button" className="vzi-btn" data-size="sm" disabled={p.busyId === c.id} onClick={() => p.onTest(c)}><FlaskConical />Testar</button>
                  <Menu c={c} {...p} />
                </span>
                <span className="col-span-2 min-w-0 text-[13px] lg:col-span-1 lg:col-start-2 lg:row-start-1">
                  <span className="vzi-cell-k">Produto</span>
                  <span className="block truncate text-foreground">{p.productName(c.product_id)}</span>
                </span>
                <span className="min-w-0 text-[13px] lg:col-start-3 lg:row-start-1">
                  <span className="vzi-cell-k">Eventos</span>
                  <span className="text-foreground">{connectionEvents(c, app)}</span>
                </span>
                <span className="min-w-0 lg:col-start-4 lg:row-start-1">
                  <span className="vzi-cell-k">Último envio</span>
                  {last && kind ? (
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Badge tone={toneOf(DELIVERY_META[kind].tone)}>{DELIVERY_META[kind].label}</Badge>
                      <span className="vzi-mono text-[11.5px] text-muted-foreground">{ago(last.created_at)}</span>
                      {(h?.failed ?? 0) > 0 && <span className="text-[12px] text-destructive">{h!.failed === 1 ? "1 falha recente" : `${h!.failed} falhas recentes`}</span>}
                    </span>
                  ) : <span className="text-[13px] text-muted-foreground">Nada enviado ainda</span>}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Menu({ c, onEdit, onToggle, onActivity, onDelete, busyId }: { c: AppConnection } & ConnectionsListProps) {
  const name = appById(c.app_name)?.name ?? c.app_name;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="vzi-btn" data-v="quiet" data-icon aria-label={`Ações da conexão ${name}`} disabled={busyId === c.id}><MoreHorizontal /></button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" collisionPadding={16} className={cn(sellerMenuContent, "w-72")}>
        <SellerMenuItem icon={ListChecks} label="Ver atividade" onSelect={() => onActivity(c)} />
        <SellerMenuItem icon={Pencil} label="Editar conexão" onSelect={() => onEdit(c)} />
        <SellerMenuItem icon={c.is_active ? Pause : Play} label={c.is_active ? "Pausar conexão" : "Reativar conexão"} onSelect={() => onToggle(c)} />
        <DropdownMenuSeparator className="my-1.5" />
        <SellerMenuItem icon={Trash2} destructive label="Remover conexão" onSelect={() => onDelete(c)} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
