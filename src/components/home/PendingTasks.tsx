import { ChevronRight, type LucideIcon } from "lucide-react";

export interface PendingTask { id: string; title: string; desc: string; icon: LucideIcon; onClick: () => void; tone: "warning" | "info" }

/** Pendências da conta: só aparece quando há algo a fazer. */
export function PendingTasks({ items }: { items: PendingTask[] }) {
  if (!items.length) return null;
  return (
    <section aria-label="Pendências" className="grid gap-3 md:grid-cols-[repeat(auto-fit,minmax(300px,1fr))]">
      {items.map((t) => (
        <button key={t.id} type="button" onClick={t.onClick} className="vzs-h-task group">
          <span className="vzs-glyph" data-size="sm" data-tone={t.tone === "warning" ? "warning" : "primary"}><t.icon /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13.5px] font-medium text-foreground">{t.title}</span>
            <span className="block text-[12.5px] text-muted-foreground">{t.desc}</span>
          </span>
          <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </button>
      ))}
    </section>
  );
}
