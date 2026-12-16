import { Link } from "react-router-dom";
import { ArrowUpRight, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "./vzi";
import { DARK_LOGO_APPS, type AppDef } from "./appCatalog";

export function AppLogo({ app, className }: { app: AppDef; className?: string }) {
  return (
    <span className={cn("vzi-logo", className)} data-dark={DARK_LOGO_APPS.has(app.id) || undefined}>
      <img src={app.logo} alt="" width={96} height={56} loading="lazy" decoding="async" />
    </span>
  );
}

/** Célula do catálogo: conectar um app novo ou acrescentar outra conexão. */
export function AppCard({ app, connected, active, onConnect, onManage }: { app: AppDef; connected: number; active: boolean; onConnect: (a: AppDef) => void; onManage: (a: AppDef) => void }) {
  const soon = !!app.comingSoon;
  const isWebhooks = app.id === "webhooks";
  return (
    <article className="vzi-app" data-soon={soon || undefined} aria-label={app.name}>
      <div className="flex items-start gap-3">
        <AppLogo app={app} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[14px] font-semibold leading-tight text-foreground">{app.name}</h3>
          <p className="vzi-mono mt-1 text-[10.5px] uppercase tracking-[0.05em] text-muted-foreground">{app.category}</p>
        </div>
        {soon ? <Badge tone="idle" plain>Em breve</Badge>
          : connected > 0 ? (
            <button type="button" onClick={() => onManage(app)} className="shrink-0 rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" aria-label={`Ver ${connected} ${connected === 1 ? "conexão" : "conexões"} de ${app.name}`}>
              <Badge tone={active ? "ok" : "idle"}>{connected === 1 ? (active ? "Conectado" : "Pausado") : `${connected} conexões`}</Badge>
            </button>
          ) : null}
      </div>
      <p className="min-h-[2.6rem] text-[13px] leading-snug text-muted-foreground">{app.desc}</p>
      {!soon && (
        <div className="mt-auto">
          {isWebhooks ? (
            <Link to="/integracoes?tab=webhooks" className="vzi-btn" data-size="sm">Abrir webhooks<ArrowUpRight /></Link>
          ) : (
            <button type="button" className="vzi-btn" data-size="sm" data-v={connected > 0 ? undefined : "primary"} onClick={() => onConnect(app)}>
              {connected > 0 ? <><Plus />Nova conexão</> : "Conectar"}
            </button>
          )}
        </div>
      )}
    </article>
  );
}
